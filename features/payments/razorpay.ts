import Razorpay from "razorpay";
import { env } from "@/lib/env";
export function gateway() {
  if (env.PAYMENTS_MODE !== "razorpay") throw Error("Razorpay is unavailable");
  return new Razorpay({
    key_id: env.RAZORPAY_KEY_ID,
    key_secret: env.RAZORPAY_KEY_SECRET,
  });
}
export async function refundPayment(id: string, amount: number, key: string) {
  const res = await fetch(
    "https://api.razorpay.com/v1/payments/" +
      encodeURIComponent(id) +
      "/refund",
    {
      method: "POST",
      headers: {
        Authorization:
          "Basic " +
          Buffer.from(
            env.RAZORPAY_KEY_ID + ":" + env.RAZORPAY_KEY_SECRET,
          ).toString("base64"),
        "Content-Type": "application/json",
        "X-Refund-Idempotency": "tagx-" + key,
      },
      body: JSON.stringify({ amount, speed: "normal" }),
      signal: AbortSignal.timeout(12000),
    },
  );
  if (!res.ok) throw Error("Refund could not be processed. Try again.");
  const r = await res.json();
  return String(r.id);
}
