import { requireRole } from "@/lib/rbac";
import { db } from "@/lib/prisma";
import { audit } from "@/lib/audit";
export async function GET() {
  const u = await requireRole("CLIENT", "CREATOR", "ADMIN");
  const [rows, count] = await Promise.all([
    db.notification.findMany({
      where: { userId: u.id },
      orderBy: { createdAt: "desc" },
      take: 10,
      select: { id: true, title: true, href: true, readAt: true },
    }),
    db.notification.count({ where: { userId: u.id, readAt: null } }),
  ]);
  return Response.json({ rows, count });
}
export async function POST() {
  const u = await requireRole("CLIENT", "CREATOR", "ADMIN");
  await db.$transaction(async (tx) => {
    await tx.notification.updateMany({
      where: { userId: u.id, readAt: null },
      data: { readAt: new Date() },
    });
    if (u.role === "ADMIN")
      await audit(tx, u.id, "READ_NOTIFICATIONS", "User", u.id);
  });
  return Response.json({ ok: true });
}
