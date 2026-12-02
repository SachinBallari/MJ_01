import type { PrismaClient } from "@prisma/client";
import { hash } from "bcryptjs";
import { planAdminSync } from "./admins";

/**
 * Idempotent: make exactly the allowlisted emails ADMIN. Never overwrites a
 * password an admin changed themselves (passwordChangedAt set).
 */
export async function syncAdmins(
  db: PrismaClient,
  allowlist: string[],
  seedPassword: string,
) {
  if (seedPassword.length < 8)
    throw Error("ADMIN_SEED_PASSWORD must contain at least 8 characters");
  const existing = await db.user.findMany({
    where: { OR: [{ role: "ADMIN" }, { email: { in: allowlist } }] },
    select: { id: true, email: true, role: true, passwordChangedAt: true },
  });
  const plan = planAdminSync(allowlist, existing);
  const passwordHash = await hash(seedPassword, 12);
  const now = new Date();
  const admin = {
    role: "ADMIN" as const,
    status: "ACTIVE" as const,
    onboardingCompletedAt: now,
    deletedAt: null,
  };
  await db.$transaction(async (tx) => {
    for (const email of plan.create)
      await tx.user.create({
        data: {
          ...admin,
          email,
          name: email.split("@")[0],
          passwordHash,
          ageConfirmedAt: now,
        },
      });
    for (const p of plan.promote) {
      await tx.user.update({
        where: { id: p.id },
        data: { ...admin, passwordHash, passwordChangedAt: null, sessionVersion: { increment: 1 } },
      });
      await tx.auditLog.create({
        data: { actorId: "admins:sync", action: "ADMIN_PROMOTED", entityType: "User", entityId: p.id, meta: { email: p.email, from: p.from } },
      });
    }
    for (const r of plan.refresh)
      await tx.user.update({ where: { id: r.id }, data: { ...admin, passwordHash } });
    for (const k of plan.keepPassword)
      await tx.user.update({ where: { id: k.id }, data: admin });
    for (const d of plan.demote) {
      await tx.user.update({
        where: { id: d.id },
        data: {
          role: "CLIENT",
          sessionVersion: { increment: 1 },
          client: {
            connectOrCreate: {
              where: { userId: d.id },
              create: { interests: [] },
            },
          },
        },
      });
      await tx.auditLog.create({
        data: { actorId: "admins:sync", action: "ADMIN_DEMOTED", entityType: "User", entityId: d.id, meta: { email: d.email } },
      });
    }
  });
  return plan;
}
