import Link from "next/link";
import { db } from "@/lib/prisma";
import { publicCreator } from "@/lib/discovery";
import { getCities, cityDistance } from "@/lib/cities";
import { ist, money } from "@/lib/format";
import { mediaUrl } from "@/lib/media";
import { slotsForDay } from "@/features/booking/slots";
import { requestableDay } from "@/features/booking/availability";
import { Avatar, Button, Card, EmptyState } from "@/components/ui";

export const metadata = { title: "Compare creators" };
export const dynamic = "force-dynamic";

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function Page({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const ids = [
    ...new Set((Array.isArray(sp.ids) ? sp.ids : one(sp.ids).split(",")).map((s) => s.trim()).filter(Boolean)),
  ].slice(0, 3);
  const category = one(sp.category),
    date = one(sp.date),
    city = one(sp.city),
    back = one(sp.q);
  const backHref = back ? "/find/results?" + back : "/find";
  if (ids.length < 2)
    return (
      <main className="wrap stack">
        <h1>Compare creators</h1>
        <EmptyState title="Choose two or three creators">
          <p>Tick Compare on two or three results to see them side by side.</p>
          <Link className="btn dark sm" href={backHref}>
            Back to results
          </Link>
        </EmptyState>
      </main>
    );
  const dayOk = requestableDay(date);
  const dayStart = dayOk ? new Date(date + "T00:00:00+05:30") : null;
  const [rows, cities] = await Promise.all([
    db.creatorProfile.findMany({
      where: { ...publicCreator, id: { in: ids } },
      include: {
        user: { select: { name: true, avatarUrl: true } },
        services: { where: { isActive: true }, orderBy: { priceInPaise: "asc" } },
        portfolio: { where: { isHidden: false, mediaType: "IMAGE" }, orderBy: { order: "asc" }, take: 3 },
        rules: true,
        exceptions: true,
        bookings: dayStart
          ? { where: { startAt: { lt: new Date(+dayStart + 86400000) }, endAt: { gt: dayStart } } }
          : { take: 0 },
      },
    }),
    getCities(),
  ]);
  const cols = ids
    .map((id) => rows.find((r) => r.id === id))
    .filter((r): r is NonNullable<typeof r> => !!r)
    .map((c) => {
      const service =
        c.services.find((s) => category && s.category.toLowerCase() === category.toLowerCase()) ?? c.services[0];
      const slots =
        dayOk && service
          ? slotsForDay(date, service.durationMinutes, c.rules, c.exceptions, c.bookings)
          : [];
      const km = city ? cityDistance(cities, city, c.city) : null;
      return { c, service, slots, km };
    });
  const carry = new URLSearchParams(back).toString();
  const rowsSpec: [string, (x: (typeof cols)[number]) => React.ReactNode][] = [
    ["Service", (x) => (x.service ? x.service.title : "—")],
    ["Price", (x) => (x.service ? money(x.service.priceInPaise) : "On request")],
    ["Rating", (x) => (x.c.ratingCount ? `${x.c.ratingAvg.toFixed(1)} (${x.c.ratingCount})` : "New")],
    ["Distance", (x) => (x.km === null ? x.c.city : x.km < 1 ? `In ${x.c.city}` : `${Math.round(x.km)} km · ${x.c.city}`)],
    [
      dayOk ? "On " + ist(date + "T12:00:00+05:30", "d MMM") : "Availability",
      (x) =>
        !dayOk
          ? "Pick a date in search"
          : x.slots.length
            ? `${x.slots.length} slot${x.slots.length === 1 ? "" : "s"} from ${ist(x.slots[0], "h:mm a")}`
            : "Not available",
    ],
    ["Styles", (x) => x.c.styles.join(", ") || "—"],
    ["Event types", (x) => x.c.eventTypes.join(", ") || "—"],
    ["Verification", (x) => (x.c.idVerifiedAt ? "ID verified" : "Not yet verified")],
    ["Delivery", (x) => (x.service ? `${x.service.deliveryDays} days` : "—")],
  ];
  return (
    <main className="wrap stack">
      <div className="between">
        <h1>Compare creators</h1>
        <Link className="text-link" href={backHref}>
          ← Back to results
        </Link>
      </div>
      <Card className="compare-wrap">
        <table className="compare-table">
          <thead>
            <tr>
              <th scope="col">
                <span className="sr-only">Detail</span>
              </th>
              {cols.map((x) => (
                <th scope="col" key={x.c.id}>
                  <div className="stack-sm">
                    <Avatar name={x.c.user.name} src={x.c.user.avatarUrl} size={48} />
                    <Link href={"/creators/" + x.c.handle + (carry ? "?" + carry : "")}>{x.c.user.name}</Link>
                    <div className="result-thumbs">
                      {x.c.portfolio.map((p) => (
                        <img key={p.id} src={mediaUrl(p.mediaUrl)} alt={p.title} loading="lazy" />
                      ))}
                    </div>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rowsSpec.map(([label, cell]) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                {cols.map((x) => (
                  <td key={x.c.id}>{cell(x)}</td>
                ))}
              </tr>
            ))}
            <tr>
              <th scope="row">
                <span className="sr-only">Action</span>
              </th>
              {cols.map((x) => (
                <td key={x.c.id}>
                  <Button asChild variant="primary" size="sm">
                    <Link
                      href={
                        "/book/" +
                        x.c.handle +
                        "?" +
                        [x.service ? "service=" + x.service.id : "", carry].filter(Boolean).join("&")
                      }
                    >
                      Request booking
                    </Link>
                  </Button>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </Card>
    </main>
  );
}
