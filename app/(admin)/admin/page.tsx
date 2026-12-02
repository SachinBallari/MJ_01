import Link from "next/link";
import { Workspace } from "@/components/shell/workspace";
import { requireRole } from "@/lib/rbac";
import { db } from "@/lib/prisma";
import { money, ist } from "@/lib/format";
import { Card, PersonCard, StatTile, SummaryPanel } from "@/components/ui";
import { TrendChart } from "@/features/creators/components/chart";
import { Approval, BookingTable } from "@/features/admin/components/controls";
export const metadata = { title: "Admin overview" };
export default async function Page() {
  await requireRole("ADMIN");
  const [rows, creators, logs] = await Promise.all([
    db.booking.findMany({
      include: {
        creator: { include: { user: true } },
        client: { include: { user: true } },
        payment: true,
      },
      orderBy: { createdAt: "desc" },
    }),
    db.creatorProfile.findMany({ include: { user: true } }),
    db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 12 }),
  ]);
  const pending = creators.filter((c) => c.status === "PENDING_REVIEW"),
    now = Date.now(),
    start = now - 30 * 86400000,
    prev = start - 30 * 86400000;
  const changes = await db.auditLog.findMany({
    where: {
      createdAt: { gte: new Date(start) },
      entityType: { in: ["Creator", "Booking"] },
    },
    orderBy: { createdAt: "asc" },
  });
  const previousCreator = new Map<
    string,
    { status: string; userStatus: string }
  >();
  const previousBooking = new Map<string, string>();
  for (const change of changes) {
    const meta = change.meta;
    if (!meta || typeof meta !== "object" || Array.isArray(meta)) continue;
    if (
      change.entityType === "Creator" &&
      !previousCreator.has(change.entityId) &&
      typeof meta.previousStatus === "string" &&
      typeof meta.previousUserStatus === "string"
    ) {
      previousCreator.set(change.entityId, {
        status: meta.previousStatus,
        userStatus: meta.previousUserStatus,
      });
    }
    if (
      change.entityType === "Booking" &&
      !previousBooking.has(change.entityId) &&
      typeof meta.from === "string"
    ) {
      previousBooking.set(change.entityId, meta.from);
    }
  }
  function stats(from: number, to: number, historical: boolean) {
    const period = rows.filter(
      (b) => +b.createdAt >= from && +b.createdAt < to,
    );
    const captured = period.filter((b) => b.payment?.status === "CAPTURED");
    const profiles = creators
      .filter((c) => +c.createdAt < to)
      .map(
        (c) =>
          (historical && previousCreator.get(c.id)) || {
            status: c.status,
            userStatus: c.user.status,
          },
      );
    return [
      captured.reduce((sum, b) => sum + b.totalInPaise, 0),
      captured.reduce((sum, b) => sum + b.platformFeeInPaise, 0),
      period.length,
      profiles.filter(
        (c) => c.status === "APPROVED" && c.userStatus === "ACTIVE",
      ).length,
      profiles.filter((c) => c.status === "PENDING_REVIEW").length,
      rows.filter(
        (b) =>
          +b.createdAt < to &&
          ((historical && previousBooking.get(b.id)) || b.status) ===
            "DISPUTED",
      ).length,
    ];
  }
  const cur = stats(start, now + 1, false),
    old = stats(prev, start, true);
  const points = Array.from({ length: 30 }, (_, i) => {
    const day = new Date(now - (29 - i) * 86400000),
      b = rows.filter(
        (x) => ist(x.createdAt, "yyyy-MM-dd") === ist(day, "yyyy-MM-dd"),
      );
    return {
      name: ist(day, "d MMM"),
      count: b.length,
      value: b.reduce(
        (n, x) =>
          n +
          (x.payment?.status === "CAPTURED" ? x.platformFeeInPaise / 100 : 0),
        0,
      ),
    };
  });
  return (
    <Workspace role="ADMIN">
      <div className="stack">
        <div className="between">
          <h1>Platform overview</h1>
          <span className="tag">Last 30 days</span>
        </div>
        <div className="kpi-row">
          {[
            "GMV",
            "Platform revenue",
            "Bookings",
            "Active creators",
            "Pending approvals",
            "Open disputes",
          ].map((l, i) => (
            <StatTile
              key={l}
              label={l}
              value={i < 2 ? money(cur[i]) : cur[i]}
              delta={(cur[i] - old[i]) / (i < 2 ? 100 : 1)}
            />
          ))}
        </div>
        <div className="two">
          <div className="stack">
            <Card>
              <h2>Bookings and revenue</h2>
              <TrendChart points={points} label="Platform revenue (₹)" second />
            </Card>
            <div className="between">
              <h2>Pending creator approvals</h2>
              <Link href="/admin/creators?status=PENDING_REVIEW">
                {pending.length} pending
              </Link>
            </div>
            <div className="grid">
              {pending.slice(0, 4).map((c) => (
                <div key={c.id} className="stack">
                  <PersonCard
                    name={c.user.name}
                    avatar={c.user.avatarUrl}
                    href={"/admin/creators?q=" + c.handle}
                    subtitle={c.headline}
                    tags={c.categories}
                  />
                  <Approval id={c.id} />
                </div>
              ))}
              {!pending.length && (
                <p>All submitted profiles have been reviewed.</p>
              )}
            </div>
            <Card>
              <h2>Recent bookings</h2>
              <BookingTable rows={rows.slice(0, 8)} />
            </Card>
          </div>
          <SummaryPanel>
            <div className="stack">
              <h2>Activity</h2>
              {logs.map((l) => (
                <div key={l.id}>
                  <small>{ist(l.createdAt)}</small>
                  <p>
                    {l.entityType} ·{" "}
                    {l.action.toLowerCase().replaceAll("_", " ")}
                  </p>
                </div>
              ))}
              <Link href="/admin/audit-log">View audit log</Link>
            </div>
          </SummaryPanel>
        </div>
      </div>
    </Workspace>
  );
}
