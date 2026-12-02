import { Receipt } from "@/features/booking/components/detail";
import { Print } from "@/features/booking/components/print";
import { Brand } from "@/components/shell/AppShell";
import { ownedBooking } from "@/lib/rbac";
import { ist } from "@/lib/format";
import { Card } from "@/components/ui";
export const metadata = {
  title: "Booking receipt",
  robots: { index: false, follow: false },
};
export default async function Page({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { b } = await ownedBooking((await params).code, ["CREATOR"]);
  return (
    <main className="narrow stack">
      <Brand />
      <Card className="stack">
        <h2>{b.serviceTitle}</h2>
        <p>
          {b.client.user.name} · {b.creator.user.name}
        </p>
        <p>{ist(b.startAt)} IST</p>
        <Receipt b={b} />
        <p>Payment status · {b.payment?.status.toLowerCase()}</p>
      </Card>
      <Print />
    </main>
  );
}
