import { ownedBooking } from "@/lib/rbac";
import { db } from "@/lib/prisma";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { notify } from "@/lib/notify";
type Ctx = { params: Promise<{ code: string }> };
export async function GET(_: Request, { params }: Ctx) {
  const { b } = await ownedBooking((await params).code);
  return Response.json(
    await db.message.findMany({
      where: { bookingId: b.id },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        body: true,
        createdAt: true,
        sender: { select: { name: true } },
      },
    }),
  );
}
export async function POST(req: Request, { params }: Ctx) {
  const { u, b } = await ownedBooking((await params).code);
  if (u.role === "CREATOR" && u.creator?.status !== "APPROVED")
    return new Response(null, { status: 403 });
  const p = z
    .object({ body: z.string().trim().min(1).max(3000) })
    .safeParse(await req.json().catch(() => null));
  if (!p.success) return new Response(null, { status: 400 });
  await db.$transaction(async (tx) => {
    await tx.message.create({
      data: { body: p.data.body, bookingId: b.id, senderId: u.id },
    });
    for (const [id, role] of [
      [b.client.userId, "client"],
      [b.creator.userId, "creator"],
    ])
      if (id !== u.id)
        await notify(
          tx,
          id,
          "Message from " + u.name,
          b.code,
          "/" + role + "/bookings/" + b.code,
          "MESSAGE",
        );
    if (u.role === "ADMIN")
      await audit(tx, u.id, "MESSAGE_SENT", "Booking", b.id);
  });
  return Response.json({ ok: true });
}
