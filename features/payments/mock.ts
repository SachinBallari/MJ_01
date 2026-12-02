import { db } from "@/lib/prisma";
import { transition } from "@/features/booking/transition";
export async function mockPay(code: string, success: boolean) {
  if (success) {
    await transition({
      actor: "PAYMENT",
      id: "mock",
      event: "pay",
      code,
      paymentId: "mock-" + code,
    });
    return;
  }
  const r = await db.payment.updateMany({
    where: {
      provider: "MOCK",
      status: { in: ["CREATED", "FAILED"] },
      booking: {
        code,
        status: "PENDING_PAYMENT",
        holdExpiresAt: { gt: new Date() },
      },
    },
    data: { status: "FAILED" },
  });
  if (!r.count) throw Error("Payment unavailable");
}
