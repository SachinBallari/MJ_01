import Link from "next/link";
import { requireRole } from "@/lib/rbac";
import { db } from "@/lib/prisma";
import { ist, money } from "@/lib/format";
import { Workspace } from "@/components/shell/workspace";
import {
  Card,
  Button,
  StatTile,
  StatusPill,
  BookingCard,
  SummaryPanel,
  EmptyState,
} from "@/components/ui";
import { ActionForm } from "@/components/ui/action-form";
import { changeBooking } from "@/features/booking/actions";
import { subMonths } from "date-fns";
import { releaseHolds } from "@/features/booking/transition";

const FILTERS: Record<string, string> = { Requests: "REQUESTED", Quoted: "QUOTED", Delivered: "DELIVERED", Completed: "COMPLETED" };
export const metadata = { title: "Creator studio" };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>;
}) {
  const u = await requireRole("CREATOR"),
    c = u.creator!;
  await releaseHolds(c.id);
  const rows = await db.booking.findMany({
      where: { creatorId: c.id },
      include: { client: { include: { user: true } }, payout: true },
      orderBy: { startAt: "asc" },
    });
  const now = new Date(),
    today = ist(now, "yyyy-MM-dd"),
    month = ist(now, "yyyy-MM"),
    last = ist(subMonths(now, 1), "yyyy-MM"),
    filter = (await searchParams).filter ?? "All",
    monthCount = rows.filter((b) => ist(b.startAt, "yyyy-MM") === month).length,
    sessions = rows.filter(
      (b) =>
        ist(b.startAt, "yyyy-MM-dd") === today &&
        !["REFUNDED", "CANCELLED", "DECLINED", "EXPIRED"].includes(b.status),
    );
  const list =
    filter === "Today"
      ? sessions
      : filter === "This week"
        ? rows.filter(
            (b) => +b.startAt >= +now && +b.startAt < +now + 7 * 86400000,
          )
        : filter === "All"
          ? [
              ...rows.filter((b) => +b.startAt >= +now),
              ...rows.filter((b) => +b.startAt < +now).reverse(),
            ]
          : rows.filter((b) => b.status === (FILTERS[filter] ?? filter.toUpperCase()));
  const pending = rows.filter((b) => b.status === "REQUESTED");
  const approved = c.status === "APPROVED";
  return (
    <Workspace role="CREATOR">
      <div className="stack">
        <div className="between">
          <div className="row">
            <h1>{u.name}</h1>
            <StatusPill status={c.status} />
          </div>
          {approved && (
            <Button asChild>
              <Link href="/creator/services?new=1">+ New Service</Link>
            </Button>
          )}
        </div>
        {!approved && (
          <Card className="stack">
            <h2>
              {c.status === "REJECTED"
                ? "Profile changes requested"
                : "Under review"}
            </h2>
            <p>
              Profile submitted →{" "}
              {c.status === "REJECTED"
                ? c.rejectionReason
                : "Awaiting admin approval"}{" "}
              → Public listing
            </p>
            {c.status === "REJECTED" && (
              <Link href="/creator/profile">Update and resubmit</Link>
            )}
          </Card>
        )}
        {pending.length > 0 && (
          <Card className="stack">
            <h2>
              {pending.length} booking {pending.length === 1 ? "request needs" : "requests need"} a reply
            </h2>
            <p>Accept at your listed price, send a quotation or decline within 48 hours.</p>
            <div>
              <Link className="btn primary" href={"/creator/bookings/" + pending[0].code}>
                Reply to the oldest request
              </Link>
            </div>
          </Card>
        )}
        <div className="kpi-row">
          <StatTile
            value={monthCount}
            label="Bookings this month"
            delta={
              monthCount -
              rows.filter((b) => ist(b.startAt, "yyyy-MM") === last).length
            }
          />
          <StatTile
            value={money(
              rows.reduce((n, b) => n + (b.payout?.amountInPaise ?? 0), 0),
            )}
            label="Earnings"
          />
          <StatTile value={c.ratingAvg.toFixed(1)} label="Rating" />
        </div>
        <div className="two">
          <div className="stack">
            <h2>New requests / Upcoming</h2>
            <div className="row">
              {["All", "Requests", "Quoted", "Today", "This week", "Delivered", "Completed"].map(
                (f) => (
                  <Link
                    className={"chip " + (filter === f ? "selected" : "")}
                    key={f}
                    href={"?filter=" + encodeURIComponent(f)}
                  >
                    {f}
                  </Link>
                ),
              )}
            </div>
            <div className="grid">
              {list.map((b) => (
                <BookingCard
                  key={b.id}
                  name={b.client.user.name}
                  avatar={b.client.user.avatarUrl}
                  role="Client"
                  title={b.serviceTitle}
                  date={ist(b.startAt)}
                  href={"/creator/bookings/" + b.code}
                  status={b.status}
                  highlight={
                    b.id ===
                    list.find(
                      (x) => x.status === "CONFIRMED" && +x.startAt >= +now,
                    )?.id
                  }
                >
                  {approved &&
                    ["CONFIRMED", "IN_PROGRESS"].includes(b.status) && (
                      <details>
                        <summary>Booking actions</summary>
                        <ActionForm action={changeBooking.bind(null, b.code)}>
                          <label>
                            Action
                            <select name="event">
                              {b.status === "CONFIRMED" ? (
                                <>
                                  <option value="start">Start session</option>
                                  <option value="cancel">Cancel booking</option>
                                </>
                              ) : (
                                <option value="deliver">Mark delivered</option>
                              )}
                            </select>
                          </label>
                          {b.status === "CONFIRMED" ? (
                            <label>
                              Cancellation reason
                              <input name="note" />
                            </label>
                          ) : (
                            <label>
                              Delivery link (optional)
                              <input name="link" type="url" />
                            </label>
                          )}
                          <Button>Apply</Button>
                        </ActionForm>
                      </details>
                    )}
                </BookingCard>
              ))}
            </div>
            {!list.length && (
              <EmptyState title="No bookings in this view">
                <Link href="/creator/availability">View availability</Link>
              </EmptyState>
            )}
          </div>
          <SummaryPanel>
            <div className="stack">
              <h2>Today</h2>
              <p>{ist(now, "EEEE, d MMMM")}</p>
              {sessions.length ? (
                sessions.map((b) => (
                  <Link href={"/creator/bookings/" + b.code} key={b.id}>
                    {ist(b.startAt, "h:mm a")} · {b.serviceTitle}
                  </Link>
                ))
              ) : (
                <p>No sessions scheduled today.</p>
              )}
            </div>
          </SummaryPanel>
        </div>
      </div>
    </Workspace>
  );
}
