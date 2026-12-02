import { settings } from "@/lib/settings";
import { pricing } from "@/features/booking/pricing";
import { money } from "@/lib/format";
import { Card } from "@/components/ui";
export const metadata = { title: "Pricing" };
export default async function Page() {
  const s = await settings(),
    p = pricing(1000000, s.commissionPercent, s.taxPercent);
  return (
    <main className="wrap stack">
      <h1>Pricing</h1>
      <p>
        Creators set their service prices. Every booking shows its full total
        before checkout.
      </p>
      <Card className="stack">
        <h2>A ₹10,000 session</h2>
        <p>
          Platform fee at {s.commissionPercent}% · {money(p.platformFeeInPaise)}
        </p>
        <p>
          GST at {s.taxPercent}% on the fee · {money(p.taxInPaise)}
        </p>
        <h3>Total {money(p.totalInPaise)}</h3>
        <p>
          Creator payout after completion ·{" "}
          {money(p.subtotalInPaise - p.platformFeeInPaise)}
        </p>
      </Card>
    </main>
  );
}
