import Link from "next/link";
import { notFound } from "next/navigation";
import { subMonths } from "date-fns";
import { db } from "@/lib/prisma";
import { requireRole } from "@/lib/rbac";
import { settings } from "@/lib/settings";
import { env } from "@/lib/env";
import { ist, money } from "@/lib/format";
import { Workspace } from "@/components/shell/workspace";
import { AccountSettings } from "@/components/shell/settings";
import { ActionForm } from "@/components/ui/action-form";
import {
  Button,
  Card,
  EmptyState,
  StatTile,
  StatusPill,
} from "@/components/ui";
import { ServiceForm } from "@/features/creators/components/service-form";
import {
  HandleInput,
  MediaField,
  PortfolioEditor,
  WeekEditor,
} from "@/features/creators/components/editors";
import { TrendChart } from "@/features/creators/components/chart";
import {
  exception,
  manageService,
  portfolio,
  updateProfile,
  weekly,
} from "@/features/creators/actions";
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
  searchParams: Promise<{ new?: string }>;
}) {
  const { section } = await params,
    u = await requireRole("CREATOR"),
    c = await db.creatorProfile.findUniqueOrThrow({
      where: { userId: u.id },
      include: {
        services: { orderBy: { order: "asc" } },
        portfolio: { orderBy: { order: "asc" } },
        exceptions: { orderBy: { date: "asc" } },
        rules: true,
        reviews: {
          where: { isHidden: false },
          include: { client: { include: { user: true } } },
        },
        payouts: { include: { booking: true }, orderBy: { createdAt: "desc" } },
      },
    });
  const cats = (await settings()).categories,
    upload = !!env.BLOB_READ_WRITE_TOKEN,
    readOnly = c.status !== "APPROVED",
    add = !!(await searchParams).new;
  let body;
  if (section === "services")
    body = (
      <>
        <details className="card" open={add}>
          <summary>Add a service</summary>
          <ServiceForm categories={cats} />
        </details>
        {c.services.map((s) => (
          <Card key={s.id} className="stack">
            <div className="between">
              <h3>{s.title}</h3>
              <StatusPill status={s.isActive ? "ACTIVE" : "INACTIVE"} />
            </div>
            <p>
              {money(s.priceInPaise)} · {s.durationMinutes} min
            </p>
            <details>
              <summary>Edit service</summary>
              <ServiceForm service={s} categories={cats} />
            </details>
            <ActionForm action={manageService.bind(null, s.id)} className="row">
              <label>
                Manage service
                <select name="operation">
                  <option value={s.isActive ? "deactivate" : "activate"}>
                    {s.isActive ? "Deactivate" : "Activate"}
                  </option>
                  <option value="up">Move up</option>
                  <option value="down">Move down</option>
                  <option value="delete">
                    Delete or retire booked service
                  </option>
                </select>
              </label>
              <Button variant="ghost">Apply change</Button>
            </ActionForm>
          </Card>
        ))}
      </>
    );
  else if (section === "portfolio")
    body = (
      <Card>
        <ActionForm action={portfolio}>
          <PortfolioEditor initial={c.portfolio} upload={upload} />
          <Button>Save portfolio</Button>
        </ActionForm>
      </Card>
    );
  else if (section === "availability")
    body = (
      <>
        <Card>
          <ActionForm action={weekly}>
            <h2>Weekly schedule</h2>
            <p>India Standard Time</p>
            <WeekEditor initial={c.rules} />
            <Button>Save schedule</Button>
          </ActionForm>
        </Card>
        <Card className="stack">
          <h2>Date exceptions</h2>
          <ActionForm action={exception}>
            <label>
              Date
              <input name="date" type="date" required />
            </label>
            <label>
              Type
              <select name="operation">
                <option value="block">Block date</option>
                <option value="extra">Add extra hours</option>
              </select>
            </label>
            <div className="row">
              <label>
                From
                <input type="time" name="from" />
              </label>
              <label>
                Until
                <input type="time" name="until" />
              </label>
            </div>
            <Button>Save exception</Button>
          </ActionForm>
          {c.exceptions.map((e) => (
            <ActionForm key={e.id} className="row" action={exception}>
              <input type="hidden" name="operation" value="remove" />
              <input
                type="hidden"
                name="date"
                value={e.date.toISOString().slice(0, 10)}
              />
              <span>
                {e.date.toISOString().slice(0, 10)} ·{" "}
                {e.isBlocked ? "Blocked" : "Extra hours"}
              </span>
              <Button variant="ghost">Remove</Button>
            </ActionForm>
          ))}
        </Card>
      </>
    );
  else if (section === "earnings") {
    const all = c.payouts;
    const points = Array.from({ length: 6 }, (_, i) => {
      const d = subMonths(new Date(), 5 - i);
      return {
        name: ist(d, "MMM"),
        value: all
          .filter((p) => ist(p.createdAt, "yyyy-MM") === ist(d, "yyyy-MM"))
          .reduce((v, p) => v + p.amountInPaise / 100, 0),
      };
    });
    body = (
      <>
        <div className="kpi-row">
          <StatTile
            label="Lifetime earnings"
            value={money(all.reduce((v, p) => v + p.amountInPaise, 0))}
          />
          <StatTile
            label="Paid"
            value={money(
              all
                .filter((p) => p.status === "PAID")
                .reduce((v, p) => v + p.amountInPaise, 0),
            )}
          />
        </div>
        <Card>
          <h2>Last six months</h2>
          <TrendChart points={points} />
        </Card>
        <Card>
          <h2>Payouts</h2>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Booking</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Reference</th>
                </tr>
              </thead>
              <tbody>
                {all.map((p) => (
                  <tr key={p.id}>
                    <td>{p.booking.code}</td>
                    <td>{money(p.amountInPaise)}</td>
                    <td>
                      <StatusPill status={p.status} />
                    </td>
                    <td>{p.reference ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!all.length && <p>Complete a booking to earn your first payout.</p>}
        </Card>
      </>
    );
  } else if (section === "reviews")
    body = c.reviews.length ? (
      c.reviews.map((r) => (
        <Card key={r.id}>
          <h3>
            {r.client.user.name} · {r.rating}/5
          </h3>
          <p>{r.comment}</p>
        </Card>
      ))
    ) : (
      <EmptyState title="No reviews yet">
        <Link href="/creator">View bookings</Link>
      </EmptyState>
    );
  else if (section === "settings") body = <AccountSettings />;
  else if (section === "profile")
    body = (
      <Card>
        <ActionForm action={updateProfile}>
          <HandleInput initial={c.handle} />
          <label>
            Headline
            <input name="headline" defaultValue={c.headline} required />
          </label>
          <label>
            Bio
            <textarea name="bio" defaultValue={c.bio} required />
          </label>
          <label>
            City
            <input name="city" defaultValue={c.city} required />
          </label>
          <label>
            Years of experience
            <input
              type="number"
              name="yearsExperience"
              defaultValue={c.yearsExperience}
            />
          </label>
          <label>
            Languages
            <input name="languages" defaultValue={c.languages.join(", ")} />
          </label>
          <label>
            Skills
            <input name="skills" defaultValue={c.skills.join(", ")} />
          </label>
          <div className="row">
            {cats.map((x) => (
              <label key={x} className="chip">
                <input
                  name="category"
                  type="checkbox"
                  value={x}
                  defaultChecked={c.categories.includes(x)}
                />
                {x}
              </label>
            ))}
          </div>
          <MediaField upload={upload} initial={u.avatarUrl ?? ""} />
          <Button>
            {c.status === "REJECTED" ? "Resubmit for review" : "Save profile"}
          </Button>
        </ActionForm>
      </Card>
    );
  else notFound();
  return (
    <Workspace role="CREATOR" section={section}>
      <div className="stack">
        {section !== "settings" && (
          <h1 style={{ textTransform: "capitalize" }}>{section}</h1>
        )}
        {readOnly && (
          <p>Profile status · {c.status.replaceAll("_", " ").toLowerCase()}</p>
        )}
        <fieldset
          className="stack"
          disabled={
            readOnly && !(section === "profile" && c.status === "REJECTED")
          }
        >
          {body}
        </fieldset>
      </div>
    </Workspace>
  );
}
