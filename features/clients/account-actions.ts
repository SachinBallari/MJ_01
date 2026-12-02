"use server";
import { z } from "zod";
import { compare, hash } from "bcryptjs";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/rbac";
import { db } from "@/lib/prisma";
import { data, passwordField, textField, httpsUrl, type Result } from "@/lib/forms";
import { phoneSchema } from "@/lib/validation/phone";
import { audit } from "@/lib/audit";
import { signOut } from "@/lib/auth";
import { enqueueSync } from "@/lib/sheets/outbox";
import { ACTIVE_STATUSES } from "@/features/booking/state";

export async function updateAccount(f: FormData): Promise<Result> {
  const u = await requireRole("CLIENT", "CREATOR");
  const p = z
    .object({
      name: textField(80),
      avatarUrl: z.union([httpsUrl, z.literal("")]),
      city: z.string().trim().max(80).optional(),
    })
    .safeParse(data(f));
  if (!p.success) return { error: p.error.issues[0].message };
  const { city, name, avatarUrl } = p.data;
  await db.user.update({
    where: { id: u.id },
    data: {
      name,
      avatarUrl: avatarUrl || null,
      ...(u.client && city !== undefined ? { client: { update: { city } } } : {}),
    },
  });
  await enqueueSync("User", u.id);
  revalidatePath("/" + u.role.toLowerCase());
  return { success: "Profile saved" };
}

/** Phone changes need the current password and never touch existing bookings. */
export async function changePhone(f: FormData): Promise<Result> {
  const u = await requireRole("CLIENT", "CREATOR");
  const phone = phoneSchema.safeParse({
    phone: f.get("phone"),
    phoneCountry: f.get("phoneCountry"),
  });
  if (!phone.success) return { error: phone.error.issues[0].message };
  if (!(await compare(String(f.get("current") ?? ""), u.passwordHash)))
    return { error: "Your current password is incorrect" };
  await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: u.id }, data: phone.data });
    await audit(tx, u.id, "PHONE_CHANGED", "User", u.id, {
      country: phone.data.phoneCountry,
    });
  });
  await enqueueSync("User", u.id);
  revalidatePath("/" + u.role.toLowerCase());
  return { success: "Mobile number updated" };
}

export async function changePassword(f: FormData): Promise<Result | void> {
  const u = await requireRole("CLIENT", "CREATOR", "ADMIN");
  const p = z
    .object({
      current: z.string().max(128),
      password: passwordField,
      confirm: z.string(),
    })
    .refine((v) => v.password === v.confirm, { message: "Passwords do not match" })
    .safeParse(data(f));
  if (!p.success) return { error: p.error.issues[0].message };
  if (!(await compare(p.data.current, u.passwordHash)))
    return { error: "Your current password is incorrect" };
  const passwordHash = await hash(p.data.password, 12);
  await db.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: u.id },
      data: {
        passwordHash,
        passwordChangedAt: new Date(),
        sessionVersion: { increment: 1 },
      },
    });
    await audit(tx, u.id, "PASSWORD_CHANGED", "User", u.id);
  });
  await signOut({ redirectTo: u.role === "ADMIN" ? "/admin/login" : "/login" });
}

/** Soft delete: anonymise the login, keep booking and payment records. */
export async function closeAccount(f: FormData): Promise<Result | void> {
  const u = await requireRole("CLIENT", "CREATOR");
  if (
    f.get("confirm") !== "DELETE" ||
    !(await compare(String(f.get("current") ?? ""), u.passwordHash))
  )
    return { error: "Enter your current password and type DELETE to confirm" };
  const open = await db.booking.count({
    where: {
      ...(u.client ? { clientId: u.client.id } : { creatorId: u.creator?.id }),
      status: { in: ACTIVE_STATUSES },
    },
  });
  if (open) return { error: "Finish or cancel your active bookings first" };
  await db.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: u.id },
      data: {
        name: "Closed account",
        email: randomUUID() + "@closed.invalid",
        phone: null,
        phoneCountry: null,
        avatarUrl: null,
        passwordHash: await hash(randomUUID(), 12),
        sessionVersion: { increment: 1 },
        status: "SUSPENDED",
        deletedAt: new Date(),
        ...(u.client
          ? { client: { update: { city: null, companyName: null, interests: [] } } }
          : {
              creator: {
                update: {
                  status: "DRAFT",
                  bio: "",
                  payoutUpiId: null,
                  payoutBankName: null,
                  payoutAccountLast4: null,
                },
              },
            }),
      },
    });
    await audit(tx, u.id, "ACCOUNT_CLOSED", "User", u.id);
  });
  await enqueueSync("User", u.id);
  await signOut({ redirectTo: "/" });
}
