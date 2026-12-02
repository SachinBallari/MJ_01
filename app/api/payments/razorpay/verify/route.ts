import { z } from "zod";
import { env } from "@/lib/env";
import { ownedBooking } from "@/lib/rbac";
import { validSignature } from "@/features/payments/signature";
import { gateway } from "@/features/payments/razorpay";
import { transition } from "@/features/booking/transition";
export async function POST(req: Request) {
  if (env.PAYMENTS_MODE !== "razorpay")
    return new Response(null, { status: 404 });
  const p = z
    .object({
      code: z.string().max(80),
      razorpay_order_id: z.string().max(100),
      razorpay_payment_id: z.string().max(100),
      razorpay_signature: z.string().length(64),
    })
    .safeParse(await req.json().catch(() => null));
  if (!p.success) return new Response(null, { status: 400 });
  const v = p.data,
    { b } = await ownedBooking(v.code, ["CLIENT"]);
  if (
    !b.payment?.providerOrderId ||
    b.payment.providerOrderId !== v.razorpay_order_id ||
    !validSignature(
      b.payment.providerOrderId + "|" + v.razorpay_payment_id,
      v.razorpay_signature,
      env.RAZORPAY_KEY_SECRET!,
    )
  )
    return new Response(null, { status: 403 });
  const pay = await gateway().payments.fetch(v.razorpay_payment_id);
  if (
    pay.order_id !== b.payment.providerOrderId ||
    Number(pay.amount) !== b.totalInPaise ||
    pay.currency !== "INR" ||
    pay.status !== "captured"
  )
    return Response.json(
      { error: "Awaiting payment capture. Check your bookings shortly." },
      { status: 409 },
    );
  await transition({
    code: b.code,
    event: "pay",
    actor: "PAYMENT",
    id: "razorpay",
    paymentId: pay.id,
  });
  return Response.json({ ok: true });
}
