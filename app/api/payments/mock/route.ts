import { z } from "zod";
import { env } from "@/lib/env";
import { ownedBooking } from "@/lib/rbac";
import { mockPay } from "@/features/payments/mock";
export async function POST(req: Request) {
  if (env.PAYMENTS_MODE !== "mock") return new Response(null, { status: 404 });
  const p = z
    .object({ code: z.string().max(80), success: z.boolean() })
    .safeParse(await req.json().catch(() => null));
  if (!p.success) return new Response(null, { status: 400 });
  const { b } = await ownedBooking(p.data.code, ["CLIENT"]);
  if (b.payment?.provider !== "MOCK")
    return new Response(null, { status: 409 });
  try {
    await mockPay(b.code, p.data.success);
    return Response.json({ ok: true });
  } catch {
    return Response.json(
      { error: "The payment hold is no longer available" },
      { status: 409 },
    );
  }
}
