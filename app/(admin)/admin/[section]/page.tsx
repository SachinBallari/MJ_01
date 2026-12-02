import { mediaUrl } from "@/lib/media";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BookingStatus } from "@prisma/client";
import { z } from "zod";
import { Workspace } from "@/components/shell/workspace";
import { db } from "@/lib/prisma";
import { requireRole } from "@/lib/rbac";
import { settings } from "@/lib/settings";
import { ist, money } from "@/lib/format";
import { Card, Button, Avatar, StatusPill } from "@/components/ui";
import { Sheet } from "@/components/ui/dialog";
import { ActionForm } from "@/components/ui/action-form";
import { Approval, BookingTable } from "@/features/admin/components/controls";
import {
  moderateCreator,
  moderateClient,
  moderateReview,
  payOut,
  saveSettings,
} from "@/features/admin/actions";
import { changeBooking } from "@/features/booking/actions";
export async function generateMetadata({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  return {
    title:
      section.slice(0, 1).toUpperCase() + section.slice(1).replaceAll("-", " "),
    robots: { index: false, follow: false },
  };
}
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ section: string }>;
  searchParams: Promise<Record<string, string>>;
}) {
  await requireRole("ADMIN");
  const { section } = await params,
    raw = await searchParams,
    s = z
      .object({
        q: z.string().max(140).catch(""),
        status: z.string().max(40).catch(""),
        creator: z.string().max(80).catch(""),
        client: z.string().max(80).catch(""),
        from: z.string().date().optional().catch(undefined),
        until: z.string().date().optional().catch(undefined),
      })
      .parse(raw);
  const match = (...v: string[]) =>
    v.join(" ").toLowerCase().includes(s.q.toLowerCase());
  const search = (
    <form className="row">
      <label>
        Search
        <input name="q" defaultValue={s.q} placeholder="Search records" />
      </label>
      <Button>Search</Button>
    </form>
  );
  let body;
  if (section === "creators") {
    const list = await db.creatorProfile.findMany({
      include: {
        user: true,
        portfolio: { orderBy: { order: "asc" } },
        services: { orderBy: { order: "asc" } },
      },
      orderBy: { createdAt: "desc" },
    });
    const rows = list.filter(
      (c) =>
        match(c.user.name, c.handle, c.city, c.user.email) &&
        (!s.status || s.status === c.status),
    );
    body = (
      <>
        {search}
        <div className="row">
          {["", "DRAFT", "PENDING_REVIEW", "APPROVED", "REJECTED"].map((v) => (
            <Link
              key={v}
              className={"chip " + (s.status === v ? "selected" : "")}
              href={"?" + new URLSearchParams({ q: s.q, status: v })}
            >
              {v ? v.toLowerCase().replace("_", " ") : "All"}
            </Link>
          ))}
        </div>
        <Card className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Creator</th>
                <th>City</th>
                <th>Status</th>
                <th>Profile</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id}>
                  <td>{c.user.name}</td>
                  <td>{c.city}</td>
                  <td>
                    <StatusPill
                      status={
                        c.user.status === "SUSPENDED" ? "SUSPENDED" : c.status
                      }
                    />
                  </td>
                  <td>
                    <Sheet
                      title={c.user.name}
                      trigger={
                        <Button size="sm" variant="ghost">
                          View profile
                        </Button>
                      }
                    >
                      <div className="stack">
                        <Avatar name={c.user.name} src={c.user.avatarUrl} />
                        <h3>{c.headline}</h3>
                        <p>{c.bio}</p>
                        <p>
                          {c.user.email} · @{c.handle} · {c.city}
                        </p>
                        <p>
                          {c.yearsExperience} years · {c.languages.join(", ")} ·{" "}
                          {c.skills.join(", ")}
                        </p>
                        <div className="grid">
                          {c.portfolio.map((p) => (
                            <img
                              key={p.id}
                              alt={p.title}
                              src={mediaUrl(p.mediaUrl)}
                              loading="lazy"
                            />
                          ))}
                        </div>
                        <h3>Services</h3>
                        {c.services.map((v) => (
                          <p key={v.id}>
                            {v.title} · {money(v.priceInPaise)}
                          </p>
                        ))}
                        <Approval id={c.id} />
                        <ActionForm action={moderateCreator.bind(null, c.id)}>
                          <label>
                            Account action
                            <select name="op">
                              <option
                                value={
                                  c.user.status === "SUSPENDED"
                                    ? "reactivate"
                                    : "suspend"
                                }
                              >
                                {c.user.status === "SUSPENDED"
                                  ? "Reactivate"
                                  : "Suspend"}
                              </option>
                              <option
                                value={c.featured ? "unfeature" : "feature"}
                              >
                                {c.featured
                                  ? "Remove from featured"
                                  : "Feature on homepage"}
                              </option>
                            </select>
                          </label>
                          <Button>Apply change</Button>
                        </ActionForm>
                      </div>
                    </Sheet>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && <p>No matches. Clear your filters.</p>}
        </Card>
      </>
    );
  } else if (section === "clients") {
    const rows = (
      await db.user.findMany({
        where: { role: "CLIENT" },
        include: {
          client: { include: { _count: { select: { bookings: true } } } },
        },
        orderBy: { name: "asc" },
      })
    ).filter((u) => match(u.name, u.email));
    body = (
      <>
        {search}
        <Card className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Status</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((u) => (
                <tr key={u.id}>
                  <td>{u.name}</td>
                  <td>{u.email}</td>
                  <td>
                    <StatusPill status={u.status} />
                  </td>
                  <td>
                    <Sheet
                      title={u.name}
                      trigger={
                        <Button variant="ghost" size="sm">
                          View client
                        </Button>
                      }
                    >
                      <div className="stack">
                        <p>
                          {u.email} · {u.phone}
                        </p>
                        <p>
                          {u.client?.city} · {u.client?._count.bookings}{" "}
                          bookings
                        </p>
                        <ActionForm action={moderateClient.bind(null, u.id)}>
                          <input
                            type="hidden"
                            name="status"
                            value={
                              u.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE"
                            }
                          />
                          <Button>
                            {u.status === "ACTIVE" ? "Suspend" : "Reactivate"}
                          </Button>
                        </ActionForm>
                      </div>
                    </Sheet>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </>
    );
  } else if (section === "bookings") {
    const rows = await db.booking.findMany({
      where: {
        ...(Object.values(BookingStatus).includes(s.status as BookingStatus)
          ? { status: s.status as BookingStatus }
          : {}),
        code: { contains: s.q, mode: "insensitive" },
        creator: {
          user: { name: { contains: s.creator, mode: "insensitive" } },
        },
        client: { user: { name: { contains: s.client, mode: "insensitive" } } },
        startAt: {
          gte: s.from ? new Date(s.from + "T00:00:00+05:30") : undefined,
          lt: s.until
            ? new Date(Date.parse(s.until + "T00:00:00+05:30") + 86400000)
            : undefined,
        },
      },
      include: {
        creator: { include: { user: true } },
        client: { include: { user: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    body = (
      <>
        <Card>
          <form className="row">
            {[
              ["q", "Code"],
              ["creator", "Creator"],
              ["client", "Client"],
              ["from", "From"],
              ["until", "Until"],
            ].map(([k, l]) => (
              <label key={k}>
                {l}
                <input
                  name={k}
                  type={["from", "until"].includes(k) ? "date" : "text"}
                  defaultValue={raw[k] ?? ""}
                />
              </label>
            ))}
            <label>
              Status
              <select name="status" defaultValue={s.status}>
                <option value="">All statuses</option>
                {Object.values(BookingStatus).map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
            <Button>Filter bookings</Button>
          </form>
        </Card>
        <Card>
          <BookingTable rows={rows} />
        </Card>
      </>
    );
  } else if (section === "payments") {
    const rows = await db.payment.findMany({
      include: { booking: true },
      orderBy: { createdAt: "desc" },
    });
    body = (
      <>
        <a download className="btn ghost" href="/api/admin/export/payments">
          Export payments CSV
        </a>
        <Card className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Booking</th>
                <th>Provider</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Refund</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id}>
                  <td>
                    <Link href={"/admin/bookings/" + p.booking.code}>
                      {p.booking.code}
                    </Link>
                  </td>
                  <td>{p.provider}</td>
                  <td>{money(p.amountInPaise)}</td>
                  <td>
                    <StatusPill status={p.status} />
                  </td>
                  <td>
                    {p.status === "CAPTURED" && (
                      <details>
                        <summary>Refund payment</summary>
                        <ActionForm
                          action={changeBooking.bind(null, p.booking.code)}
                        >
                          <input type="hidden" name="event" value="refund" />
                          <label>
                            Refund reason
                            <input name="note" required />
                          </label>
                          <Button variant="danger">Confirm full refund</Button>
                        </ActionForm>
                      </details>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </>
    );
  } else if (section === "payouts") {
    const rows = await db.payout.findMany({
      include: { booking: true, creator: { include: { user: true } } },
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    });
    body = (
      <>
        <a download className="btn ghost" href="/api/admin/export/payouts">
          Export payouts CSV
        </a>
        {[...new Set(rows.map((p) => p.creatorId))].map((id) => {
          const list = rows.filter((p) => p.creatorId === id),
            c = list[0].creator;
          return (
            <Card key={id} className="stack">
              <h2>{c.user.name}</h2>
              <p>
                {c.payoutUpiId ||
                  [c.payoutBankName, c.payoutAccountLast4]
                    .filter(Boolean)
                    .join(" · ")}
              </p>
              {list.map((p) => (
                <div className="between" key={p.id}>
                  <span>
                    {p.booking.code} · {money(p.amountInPaise)}
                  </span>
                  <StatusPill status={p.status} />
                  {p.status === "PENDING" ? (
                    <ActionForm
                      className="row"
                      action={payOut.bind(null, p.id)}
                    >
                      <label>
                        Payment reference
                        <input name="reference" required />
                      </label>
                      <Button size="sm">Mark as paid</Button>
                    </ActionForm>
                  ) : (
                    <small>{p.reference}</small>
                  )}
                </div>
              ))}
            </Card>
          );
        })}
        {!rows.length && <p>Payouts appear when a booking is completed.</p>}
      </>
    );
  } else if (section === "reviews") {
    const rows = await db.review.findMany({
      include: {
        client: { include: { user: true } },
        creator: { include: { user: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    body = rows.map((r) => (
      <Card className="stack" key={r.id}>
        <h3>
          {r.client.user.name} · {r.rating}/5
        </h3>
        <p>
          For {r.creator.user.name} · {r.isHidden ? "Hidden" : "Visible"}
        </p>
        <p>{r.comment}</p>
        <ActionForm action={moderateReview.bind(null, r.id)}>
          <input type="hidden" name="op" value={r.isHidden ? "show" : "hide"} />
          <Button variant="ghost">
            {r.isHidden ? "Unhide review" : "Hide review"}
          </Button>
        </ActionForm>
      </Card>
    ));
  } else if (section === "settings") {
    const cfg = await settings();
    body = (
      <>
        <Link href="/admin/settings/security">Password and security</Link>
        <Card>
          <ActionForm action={saveSettings}>
            {(
              [
                "commissionPercent",
                "taxPercent",
                "holdMinutes",
                "cancellationWindowHours",
              ] as const
            ).map((k) => (
              <label key={k}>
                {
                  {
                    commissionPercent: "Commission (%)",
                    taxPercent: "Tax on platform fee (%)",
                    holdMinutes: "Hold duration (minutes)",
                    cancellationWindowHours: "Cancellation window (hours)",
                  }[k]
                }
                <input
                  name={k}
                  type="number"
                  min="0"
                  step={k.endsWith("Percent") ? ".01" : "1"}
                  defaultValue={cfg[k]}
                  required
                />
              </label>
            ))}
            <label>
              Categories (comma-separated)
              <input
                name="categories"
                defaultValue={cfg.categories.join(", ")}
                required
              />
            </label>
            <Button>Save settings</Button>
            <label>Event types (comma-separated)<input name="eventTypes" defaultValue={cfg.eventTypes.join(", ")} required /></label>
            <label>Style tags (comma-separated)<input name="styleTags" defaultValue={cfg.styleTags.join(", ")} required /></label>
          </ActionForm>
        </Card>
      </>
    );
  } else if (section === "audit-log") {
    const rows = await db.auditLog.findMany({
      where: {
        OR: ["action", "actorId", "entityId", "entityType"].map((k) => ({
          [k]: { contains: s.q, mode: "insensitive" },
        })),
      },
      orderBy: { createdAt: "desc" },
      take: 300,
    });
    body = (
      <>
        {search}
        <Card className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Time (IST)</th>
                <th>Action</th>
                <th>Entity</th>
                <th>Actor</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>{ist(r.createdAt)}</td>
                  <td>{r.action}</td>
                  <td>{r.entityType}</td>
                  <td>{r.actorId}</td>
                  <td>{JSON.stringify(r.meta)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </>
    );
  } else notFound();
  return (
    <Workspace role="ADMIN" section={section}>
      <div className="stack">
        <h1 style={{ textTransform: "capitalize" }}>
          {section.replace("-", " ")}
        </h1>
        {body}
      </div>
    </Workspace>
  );
}
