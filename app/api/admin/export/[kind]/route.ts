import { requireRole } from "@/lib/rbac";
import { db } from "@/lib/prisma";
import { z } from "zod";
const cell = (v: unknown) => {
  let s = String(v ?? "");
  if (/^[=+@\-\t\r]/.test(s)) s = "'" + s;
  return '"' + s.replaceAll('"', '""') + '"';
};
export async function GET(
  _: Request,
  { params }: { params: Promise<{ kind: string }> },
) {
  await requireRole("ADMIN");
  const p = z.enum(["payments", "payouts"]).safeParse((await params).kind);
  if (!p.success) return new Response(null, { status: 404 });
  const rows =
    p.data === "payments"
      ? [
          [
            "Booking",
            "Provider",
            "Amount (paise)",
            "Status",
            "Gateway reference",
          ],
          ...(await db.payment.findMany({ include: { booking: true } })).map(
            (x) => [
              x.booking.code,
              x.provider,
              x.amountInPaise,
              x.status,
              x.providerPaymentId,
            ],
          ),
        ]
      : [
          ["Creator", "Booking", "Amount (paise)", "Status", "Reference"],
          ...(
            await db.payout.findMany({
              include: { creator: { include: { user: true } }, booking: true },
            })
          ).map((x) => [
            x.creator.user.name,
            x.booking.code,
            x.amountInPaise,
            x.status,
            x.reference,
          ]),
        ];
  return new Response(rows.map((r) => r.map(cell).join(",")).join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition":
        'attachment; filename="tagx-' + p.data + '.csv"',
      "Cache-Control": "private, no-store",
    },
  });
}
