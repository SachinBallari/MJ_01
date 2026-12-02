"use server";
import { APP_NAME } from "@/lib/config";
import { z } from "zod";
import { hash } from "bcryptjs";
import { randomUUID } from "node:crypto";
import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { cookies, headers } from "next/headers";
import { db } from "@/lib/prisma";
import { signIn, signOut, clientIp } from "@/lib/auth";
import { BROWSER_SESSION_COOKIE } from "@/lib/auth.config";
import { emailField, textField, data, type Result } from "@/lib/forms";
import { passwordSchema } from "@/lib/validation/password";
import { GENERIC_LOGIN_ERROR, loginDestination } from "@/lib/auth-rules";
import { isAllowlisted } from "@/lib/admins";
import { env } from "@/lib/env";
import { email } from "@/lib/email";
import { newResetToken, hashResetToken, resetTokenUsable } from "@/lib/reset";
import { limiter } from "@/lib/rate-limit";
import { enqueueSync } from "@/lib/sheets/outbox";

async function markBrowserSession(remember: boolean) {
  const jar = await cookies();
  if (remember) jar.delete(BROWSER_SESSION_COOKIE);
  else
    jar.set(BROWSER_SESSION_COOKIE, "1", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
    });
}

export async function login(f: FormData): Promise<Result> {
  const p = z
    .object({
      email: emailField,
      password: z.string().max(128),
      portal: z.enum(["public", "admin"]),
      remember: z.string().optional(),
      callbackUrl: z.string().max(500).optional(),
    })
    .safeParse(data(f));
  if (!p.success) return { error: GENERIC_LOGIN_ERROR };
  const { email: address, password, portal, callbackUrl } = p.data;
  const remember = p.data.remember === "on";
  try {
    await signIn("credentials", {
      email: address,
      password,
      portal,
      remember: remember ? "true" : "false",
      redirect: false,
    });
  } catch (e) {
    if (e instanceof AuthError) return { error: GENERIC_LOGIN_ERROR };
    throw e;
  }
  await markBrowserSession(remember);
  const u = await db.user.findUniqueOrThrow({ where: { email: address } });
  return {
    navigate:
      u.status === "SUSPENDED"
        ? "/suspended"
        : loginDestination(u.role, !!u.onboardingCompletedAt, callbackUrl),
  };
}

export async function signup(f: FormData): Promise<Result> {
  const p = z
    .object({
      role: z.enum(["CLIENT", "CREATOR"], {
        message: "Choose whether you are hiring or offering services",
      }),
      name: textField(80),
      email: emailField,
      password: passwordSchema,
      confirm: z.string(),
      age: z.literal("on", { message: "Confirm that you are 18 or older" }),
      terms: z.literal("on", { message: "Accept the terms to continue" }),
      consent: z.literal("on").optional(),
    })
    .refine((v) => v.password === v.confirm, {
      message: "Passwords do not match",
      path: ["confirm"],
    })
    .safeParse(data(f));
  if (!p.success) return { error: p.error.issues[0].message };
  const { name, email: address, password, role } = p.data;
  const h = await headers();
  if (!limiter.take("signup" + clientIp(h), 25, 900000))
    return { error: "Too many sign-ups from this network. Try again later." };
  if (isAllowlisted(address, env.ADMIN_EMAILS))
    return { error: "This email is reserved." };
  if (await db.user.findUnique({ where: { email: address } }))
    return { error: "An account with this email already exists. Sign in instead." };
  const now = new Date();
  const user = await db.user.create({
    data: {
      name,
      email: address,
      passwordHash: await hash(password, 12),
      role,
      ageConfirmedAt: now,
      recommendationConsent: !!p.data.consent,
      consentAt: p.data.consent ? now : null,
      ...(role === "CLIENT"
        ? { client: { create: { interests: [] } } }
        : {
            creator: {
              create: {
                handle: "draft-" + randomUUID(),
                categories: [],
                skills: [],
                languages: [],
              },
            },
          }),
    },
  });
  await enqueueSync("User", user.id);
  if (role === "CREATOR") await enqueueSync("Creator", user.id);
  await signIn("credentials", {
    email: address,
    password,
    portal: "public",
    remember: "false",
    redirect: false,
  });
  await markBrowserSession(false);
  return { navigate: "/onboarding/" + role.toLowerCase() };
}

export async function logout() {
  (await cookies()).delete(BROWSER_SESSION_COOKIE);
  await signOut({ redirectTo: "/" });
}

/** Create a reset link for a user and email it. Returns the link. */
export async function issueResetLink(userId: string, to: string) {
  const t = newResetToken();
  await db.$transaction([
    db.passwordResetToken.updateMany({
      where: { userId, usedAt: null },
      data: { usedAt: new Date() },
    }),
    db.passwordResetToken.create({
      data: { userId, tokenHash: t.tokenHash, expiresAt: t.expiresAt },
    }),
  ]);
  const link = env.AUTH_URL + "/reset-password/" + t.token;
  await email(
    to,
    "Reset your " + APP_NAME + " password",
    "Use this link within 30 minutes to set a new password:\n\n" +
      link +
      "\n\nIf you did not ask for this, ignore this email.",
  );
  return link;
}

export async function forgot(f: FormData): Promise<Result> {
  const p = emailField.safeParse(f.get("email"));
  if (!p.success) return { error: "Enter a valid email" };
  const ip = clientIp(await headers());
  const done: Result = {
    success: "If an account exists for that email, we've sent a reset link.",
  };
  if (!limiter.take("reset" + ip + p.data, 3, 900000)) return done;
  const u = await db.user.findUnique({ where: { email: p.data } });
  if (!u || u.deletedAt) return done;
  const link = await issueResetLink(u.id, u.email);
  if (!env.RESEND_API_KEY && process.env.NODE_ENV !== "production")
    return { ...done, devLink: link };
  return done;
}

export async function reset(f: FormData): Promise<Result> {
  const p = z
    .object({
      token: z.string().min(10).max(200),
      password: passwordSchema,
      confirm: z.string(),
    })
    .refine((v) => v.password === v.confirm, {
      message: "Passwords do not match",
    })
    .safeParse(data(f));
  if (!p.success) return { error: p.error.issues[0].message };
  const row = await db.passwordResetToken.findUnique({
    where: { tokenHash: hashResetToken(p.data.token) },
  });
  if (!resetTokenUsable(row))
    return { error: "This reset link is invalid or has expired. Request a new one." };
  const passwordHash = await hash(p.data.password, 12);
  const ok = await db.$transaction(async (tx) => {
    const used = await tx.passwordResetToken.updateMany({
      where: { id: row!.id, usedAt: null },
      data: { usedAt: new Date() },
    });
    if (!used.count) return false;
    await tx.user.update({
      where: { id: row!.userId },
      data: {
        passwordHash,
        passwordChangedAt: new Date(),
        sessionVersion: { increment: 1 },
      },
    });
    await tx.passwordResetToken.updateMany({
      where: { userId: row!.userId, usedAt: null },
      data: { usedAt: new Date() },
    });
    await tx.auditLog.create({
      data: {
        actorId: row!.userId,
        action: "PASSWORD_RESET",
        entityType: "User",
        entityId: row!.userId,
        meta: {},
      },
    });
    return true;
  });
  if (!ok) return { error: "This reset link has already been used." };
  redirect("/login?reset=1");
}
