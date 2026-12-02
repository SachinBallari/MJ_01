import Link from "next/link";
import { Workspace } from "@/components/shell/workspace";
import { Welcome } from "@/components/shell/welcome";
import { requireRole } from "@/lib/rbac";
import { db } from "@/lib/prisma";
import { BookingCard, Button, EmptyState, StatTile } from "@/components/ui";
import { money, ist } from "@/lib/format";
import { releaseHolds } from "@/features/booking/transition";
export const metadata = { title: "Client workspace" };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string; welcome?: string }>;
}) {
  const u = await requireRole("CLIENT");
  await releaseHolds();
  const rows = await db.booking.findMany({
      where: { client: { userId: u.id } },
      include: { creator: { include: { user: true } }, payment: true },
      orderBy: { startAt: "asc" },
    }),
    q = await searchParams,
    filter = q.filter ?? "All",
    up = rows.filter(
      (b) =>
        b.startAt >= new Date() &&
        ["CONFIRMED", "IN_PROGRESS"].includes(b.status),
    );
  const list =
    filter === "Upcoming"
      ? up
      : filter === "Cancelled"
        ? rows.filter((b) => ["CANCELLED", "REFUNDED", "DECLINED", "EXPIRED"].includes(b.status))
        : filter === "Requested"
          ? rows.filter((b) => b.status === "REQUESTED")
        : filter === "All"
          ? [...up, ...rows.filter((b) => !up.includes(b)).reverse()]
          : rows.filter((b) => b.status === filter.toUpperCase());
  return (
    <Workspace role="CLIENT">
      <div className="stack">
        {q.welcome && <Welcome />}
        <div className="between">
          <h1>Hi, {u.name.split(" ")[0]}</h1>
          <Button asChild>
            <Link href="/find">Find talent</Link>
          </Button>
        </div>
        {rows.some((b) => b.status === "QUOTED") && (
          <p className="notice" role="status">
            You have {rows.filter((b) => b.status === "QUOTED").length} quotation(s) waiting for your reply.{" "}
            <Link href="?filter=Quoted">Review quotations</Link>
          </p>
        )}
        <div className="kpi-row">
          <StatTile value={up.length} label="Upcoming" />
          <StatTile
            value={rows.filter((b) => b.status === "COMPLETED").length}
            label="Completed"
          />
          <StatTile
            value={money(
              rows
                .filter((b) => b.payment?.status === "CAPTURED")
                .reduce((n, b) => n + b.totalInPaise, 0),
            )}
            label="Total spent"
          />
        </div>
        <h2>Upcoming bookings</h2>
        <div className="row">
          {["All", "Requested", "Quoted", "Upcoming", "Delivered", "Completed", "Cancelled"].map(
            (f) => (
              <Link
                key={f}
                className={"chip " + (f === filter ? "selected" : "")}
                href={"?filter=" + f}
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
              title={b.serviceTitle}
              name={b.creator.user.name}
              avatar={b.creator.user.avatarUrl}
              role="Creator"
              date={ist(b.startAt)}
              status={b.status}
              href={"/client/bookings/" + b.code}
              highlight={b.id === up[0]?.id}
            />
          ))}
        </div>
        {!list.length && (
          <EmptyState title="No bookings here yet">
            <Link href="/find">Find talent</Link>
          </EmptyState>
        )}
      </div>
    </Workspace>
  );
}
