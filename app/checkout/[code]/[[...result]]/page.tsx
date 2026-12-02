import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ownedBooking } from "@/lib/rbac";
import { money, ist } from "@/lib/format";
import { Brand } from "@/components/shell/AppShell";
import { Card, Button, StatusPill } from "@/components/ui";
import { Checkout } from "@/features/booking/components/checkout";
export const metadata = {
  title: "Checkout",
  robots: { index: false, follow: false },
};
export default async function Page({
  params,
}: {
  params: Promise<{ code: string; result?: string[] }>;
}) {
  const { code, result } = await params,
    { b } = await ownedBooking(code, ["CLIENT"]);
  const route = result?.join("/");
  if (route && !["success", "failed"].includes(route)) notFound();
  const captured = b.payment?.status === "CAPTURED";
  if (captured && route !== "success")
    redirect("/checkout/" + code + "/success");
  if (!captured && route === "success") redirect("/checkout/" + code);
  const valid =
    b.status === "PENDING_PAYMENT" &&
    b.holdExpiresAt &&
    b.holdExpiresAt > new Date();
  return (
    <main className="narrow stack">
      <Brand />
      <Card variant={captured ? "highlight" : ""} className="stack">
        <div className="eyebrow">{code}</div>
        <h1 style={{ fontSize: 36 }}>
          {captured
            ? "Booking confirmed"
            : route === "failed"
              ? "Payment failed"
              : valid
                ? "Review your order"
                : "Booking hold ended"}
        </h1>
        <StatusPill status={b.status} />
        <h3>{b.serviceTitle}</h3>
        <p>
          {b.creator.user.name} · {ist(b.startAt)} IST
        </p>
        <div className="between">
          <strong>Total</strong>
          <strong>{money(b.totalInPaise)}</strong>
        </div>
        {captured ? (
          <>
            <a className="btn ghost" href={"/api/ics/" + code}>
              Add to calendar
            </a>
            <Button asChild>
              <Link href={"/client/bookings/" + code}>Go to my booking</Link>
            </Button>
          </>
        ) : valid ? (
          route === "failed" ? (
            <Link className="btn primary" href={"/checkout/" + code}>
              Retry payment
            </Link>
          ) : (
            <Checkout
              code={code}
              amount={b.totalInPaise}
              mock={b.payment?.provider === "MOCK"}
              expiry={b.holdExpiresAt!.toISOString()}
            />
          )
        ) : (
          <Link href={"/book/" + b.creator.handle}>Choose another slot</Link>
        )}
      </Card>
    </main>
  );
}
