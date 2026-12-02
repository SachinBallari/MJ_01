import { cache } from "react";
import { redirect, notFound } from "next/navigation";
import type { Role } from "@prisma/client";
import { auth } from "./auth";
import { db } from "./prisma";
import { env } from "./env";
import { home } from "./identity";
import { cookies } from "next/headers";
import { isAdminAccess } from "./admins";
import { BROWSER_SESSION_COOKIE } from "./auth.config";
export const currentUser = cache(async () => {
  const session = await auth();
  if (!session?.user?.id) return null;
  if (
    !session.user.remember &&
    !(await cookies()).has(BROWSER_SESSION_COOKIE)
  )
    return null;
  const user = await db.user.findUnique({
    where: { id: session.user.id },
    include: { client: true, creator: true },
  });
  if (
    !user ||
    user.deletedAt ||
    user.sessionVersion !== session.user.version ||
    user.role !== session.user.role ||
    (user.role === "ADMIN" && !isAdminAccess(user, env.ADMIN_EMAILS))
  )
    return null;
  return user;
});
export async function requireRole(...roles: Role[]) {
  const u = await currentUser();
  if (!u)
    redirect(
      roles.length === 1 && roles[0] === "ADMIN" ? "/admin/login" : "/login",
    );
  if (u.status === "SUSPENDED") redirect("/suspended");
  if (!roles.includes(u.role))
    redirect(
      roles.length === 1 && roles[0] === "ADMIN"
        ? "/admin/login"
        : home(u.role, !!u.onboardingCompletedAt),
    );
  return u;
}
export async function requireApproved() {
  const u = await requireRole("CREATOR");
  if (u.creator?.status !== "APPROVED")
    throw Error("Creator approval is required");
  return u;
}
export async function ownedBooking(
  code: string,
  roles: Role[] = ["CLIENT", "CREATOR", "ADMIN"],
) {
  const u = await requireRole(...roles);
  const b = await db.booking.findFirst({
    where: {
      code,
      ...(u.role === "CLIENT"
        ? { client: { userId: u.id } }
        : u.role === "CREATOR"
          ? { creator: { userId: u.id } }
          : {}),
    },
    include: {
      client: { include: { user: true } },
      creator: { include: { user: true } },
      service: true,
      payment: true,
      payout: true,
      review: true,
    },
  });
  if (!b) notFound();
  return { u, b };
}
/** An enquiry the signed-in client or creator is part of (admins can read all). */
export async function ownedEnquiry(
  id: string,
  roles: Role[] = ["CLIENT", "CREATOR", "ADMIN"],
) {
  const u = await requireRole(...roles);
  const e = await db.enquiry.findFirst({
    where: {
      id,
      ...(u.role === "CLIENT"
        ? { client: { userId: u.id } }
        : u.role === "CREATOR"
          ? { creator: { userId: u.id } }
          : {}),
    },
    include: {
      client: { include: { user: true } },
      creator: { include: { user: true } },
      bookings: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!e) notFound();
  return { u, e };
}
