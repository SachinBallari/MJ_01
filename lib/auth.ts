import { APP_NAME } from "@/lib/config";
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { compare } from "bcryptjs";
import { z } from "zod";
import { db } from "./prisma";
import { env } from "./env";
import { authConfig } from "./auth.config";
import { isAllowlisted } from "./admins";
import { LOGIN_WINDOW_MS, LOCK_MS, lockedUntil } from "./auth-rules";
import { enqueueSync } from "./sheets/outbox";

const creds = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(1).max(128),
  portal: z.enum(["admin", "public"]).default("public"),
  remember: z
    .union([z.literal("on"), z.literal("true"), z.literal("false"), z.literal("")])
    .optional(),
});

export function clientIp(headers: Headers) {
  return (
    headers.get("x-real-ip") ??
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "local"
  );
}

export const { auth, handlers, signIn, signOut } = NextAuth({
  ...authConfig,
  logger: {
    error(e) {
      if (e.name !== "CredentialsSignin")
        console.error("[" + APP_NAME + " auth]", e.name, e.message);
    },
  },
  providers: [
    Credentials({
      credentials: { email: {}, password: {}, portal: {}, remember: {} },
      async authorize(raw, req) {
        const parsed = creds.safeParse(raw);
        if (!parsed.success) return null;
        const { email, password, portal } = parsed.data;
        const remember = parsed.data.remember === "on" || parsed.data.remember === "true";
        const ip = clientIp(req.headers),
          userAgent = req.headers.get("user-agent")?.slice(0, 300) ?? null;
        const failures = await db.loginAttempt.findMany({
          where: {
            ip,
            email,
            success: false,
            createdAt: { gte: new Date(Date.now() - LOGIN_WINDOW_MS - LOCK_MS) },
          },
          select: { createdAt: true },
          orderBy: { createdAt: "desc" },
          take: 20,
        });
        const locked = !!lockedUntil(failures.map((f) => f.createdAt));
        const user = await db.user.findUnique({ where: { email } });
        const roleOk =
          !!user &&
          !user.deletedAt &&
          (user.role === "ADMIN"
            ? isAllowlisted(user.email, env.ADMIN_EMAILS)
            : portal === "public");
        const success =
          !locked &&
          roleOk &&
          !!user &&
          (await compare(password, user.passwordHash));
        const attempt = await db.loginAttempt.create({
          data: { email, ip, userAgent, success, role: user?.role ?? null },
        });
        await enqueueSync("LoginAttempt", attempt.id);
        if (!success || !user) return null;
        await db.user.update({
          where: { id: user.id },
          data: { lastLoginAt: new Date() },
        });
        await enqueueSync("User", user.id);
        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          status: user.status,
          version: user.sessionVersion,
          remember,
        };
      },
    }),
  ],
});
