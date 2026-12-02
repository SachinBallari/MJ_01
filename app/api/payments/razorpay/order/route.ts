import { z } from "zod";
import { env } from "@/lib/env";
import { ownedBooking } from "@/lib/rbac";
import { db } from "@/lib/prisma";
import { gateway } from "@/features/payments/razorpay";
export async function POST(req: Request) {
  if (env.PAYMENTS_MODE !== "razorpay")
    return new Response(null, { status: 404 });
  const p = z
    .object({ code: z.string().max(80) })
    .safeParse(await req.json().catch(() => null));
  if (!p.success) return new Response(null, { status: 400 });
  const { b } = await ownedBooking(p.data.code, ["CLIENT"]);
  const result = await db.$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Booking" WHERE id=${b.id} FOR UPDATE`;
      const row = await tx.booking.findUniqueOrThrow({
        where: { id: b.id },
        include: { payment: true },
      });
      if (
        row.status !== "PENDING_PAYMENT" ||
        !row.holdExpiresAt ||
        row.holdExpiresAt <= new Date() ||
        row.payment?.provider !== "RAZORPAY"
      )
        return null;
      let order = row.payment.providerOrderId;
      if (!order) {
        const created = await gateway().orders.create({
          amount: row.totalInPaise,
          currency: "INR",
          receipt: b.code,
        });
        order = created.id;
        await tx.payment.update({
          where: { bookingId: b.id },
          data: { providerOrderId: order },
        });
      }
      return {
        order,
        amount: row.totalInPaise,
        key: env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
      };
    },
    { timeout: 20000 },
  );
  return result ? Response.json(result) : new Response(null, { status: 409 });
}
