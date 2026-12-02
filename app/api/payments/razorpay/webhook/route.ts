import { z } from "zod";
import { env } from "@/lib/env";
import { validSignature } from "@/features/payments/signature";
import { db } from "@/lib/prisma";
import { transition } from "@/features/booking/transition";
export async function POST(req: Request) {
  if (env.PAYMENTS_MODE !== "razorpay")
    return new Response(null, { status: 404 });
  const raw = await req.text();
  if (
    !validSignature(
      raw,
      req.headers.get("x-razorpay-signature"),
      env.RAZORPAY_WEBHOOK_SECRET!,
    )
  )
    return new Response(null, { status: 403 });
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return new Response(null, { status: 400 });
  }
  const event = z.object({ event: z.string() }).safeParse(body);
  if (!event.success) return new Response(null, { status: 400 });
  if (event.data.event !== "payment.captured")
    return Response.json({ received: true });
  const parsed = z
    .object({
      payload: z.object({
        payment: z.object({
          entity: z.object({
            id: z.string(),
            order_id: z.string(),
            amount: z.number().int(),
            currency: z.literal("INR"),
            status: z.literal("captured"),
          }),
        }),
      }),
    })
    .safeParse(body);
  if (!parsed.success) return new Response(null, { status: 400 });
  const pay = parsed.data.payload.payment.entity,
    record = await db.payment.findUnique({
      where: { providerOrderId: pay.order_id },
      include: { booking: true },
    });
  if (
    !record ||
    record.provider !== "RAZORPAY" ||
    record.amountInPaise !== pay.amount
  )
    return new Response(null, { status: 409 });
  await transition({
    code: record.booking.code,
    actor: "PAYMENT",
    id: "razorpay",
    event: "pay",
    paymentId: pay.id,
  });
  return Response.json({ received: true });
}
