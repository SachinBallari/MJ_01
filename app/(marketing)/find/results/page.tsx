import Link from "next/link";
import { Button, Card, EmptyState } from "@/components/ui";
import { currentUser } from "@/lib/rbac";
import { db } from "@/lib/prisma";
import { ist, money } from "@/lib/format";
import { type Criteria, criteriaQuery, emptyReason, parseCriteria } from "@/lib/matching/score";
import { searchCreators } from "@/lib/matching/search";
import { searchLabel } from "@/lib/matching/label";
import { ResultCard } from "@/features/matching/components/result-card";

export const metadata = { title: "Your matches" };
export const dynamic = "force-dynamic";

type SP = Record<string, string | string[] | undefined>;

function flatten(sp: SP) {
  const out: Record<string, string | string[]> = {};
  for (const [k, v] of Object.entries(sp)) if (v !== undefined) out[k] = k === "styles" ? v : Array.isArray(v) ? v[0] : v;
  return out;
}

const nextDay = (d: string) => new Date(+new Date(d + "T00:00:00Z") + 86400000).toISOString().slice(0, 10);


export default async function Page({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = flatten(await searchParams);
  const today = ist(new Date(), "yyyy-MM-dd");
  const parsed = parseCriteria(sp, today);
  const refine = "/find?" + new URLSearchParams(
    Object.entries(sp).flatMap(([k, v]) => (Array.isArray(v) ? v.map((x) => [k, x]) : [[k, v]])),
  ).toString();
  if (!parsed.success)
    return (
      <main className="wrap stack">
        <h1>Check your search</h1>
        <Card className="stack">
          <ul className="rule-list">
            {parsed.error.issues.map((i) => (
              <li key={i.path.join(".") + i.message}>{i.message}</li>
            ))}
          </ul>
          <div>
            <Button asChild variant="primary">
              <Link href={refine}>Refine search</Link>
            </Button>
          </div>
        </Card>
      </main>
    );
  const q = parsed.data;
  const u = await currentUser();
  const isClient = u?.role === "CLIENT" && !!u.client;
  const [res, saved] = await Promise.all([
    searchCreators(q, u ? { id: u.id, recommendationConsent: u.recommendationConsent } : null),
    isClient
      ? db.savedCreator.findMany({ where: { clientId: u!.client!.id }, select: { creatorId: true } })
      : Promise.resolve([]),
  ]);
  const savedIds = new Set(saved.map((s) => s.creatorId));
  const query = criteriaQuery(q);
  const label = searchLabel(q);
  const chips = [
    q.category,
    q.eventType,
    ist(q.date + "T12:00:00+05:30", "EEE d MMM") + (q.start ? ", " + q.start : ""),
    q.hours + (q.hours === 1 ? " hour" : " hours"),
    q.city + (q.extraKm ? ` (+${q.extraKm} km)` : ""),
    money(q.budgetMin * 100) + "–" + money(q.budgetMax * 100),
    ...q.styles,
  ];
  const card = (r: (typeof res.items)[number], i: number) => (
    <ResultCard
      key={r.id}
      r={r}
      position={i}
      query={query}
      label={label}
      matchEventId={res.matchEventId}
      saved={savedIds.has(r.id)}
      canShortlist={isClient}
    />
  );
  const why = emptyReason(res);
  const widen = (patch: Partial<Criteria>) => "/find/results?" + criteriaQuery({ ...q, ...patch });
  return (
    <main className="wrap stack">
      <header className="between">
        <div className="stack-sm">
          <div className="eyebrow">Your matches</div>
          <h1>
            {res.items.length} {res.items.length === 1 ? "creator" : "creators"} for your {q.eventType.toLowerCase()}
          </h1>
        </div>
        <Button asChild variant="ghost">
          <Link href={refine}>Refine</Link>
        </Button>
      </header>
      <ul className="criteria-chips" aria-label="Your search">
        {chips.map((c) => (
          <li className="chip" key={c}>
            {c}
          </li>
        ))}
      </ul>
      {res.items.length === 0 ? (
        <EmptyState
          title={
            why === "category"
              ? `No approved ${q.category.toLowerCase()}s yet`
              : why === "availability"
                ? "Everyone who matches is booked at that time"
                : `No one who matches travels to ${q.city}`
          }
        >
          <p>
            {why === "category"
              ? "Try a related category or browse the directory."
              : why === "availability"
                ? `${res.removed.availability} creator(s) are busy or not working then. Try another date or time.`
                : `${res.removed.distance} creator(s) are outside their travel radius. Widen the distance you will cover travel for.`}
          </p>
          <div className="row">
            {why === "availability" && (
              <>
                <Link className="btn dark sm" href={widen({ date: nextDay(q.date) })}>
                  Try the next day
                </Link>
                {q.start && (
                  <Link className="btn ghost sm" href={widen({ start: undefined })}>
                    Any time that day
                  </Link>
                )}
              </>
            )}
            {why === "distance" && (
              <Link className="btn dark sm" href={widen({ extraKm: Math.min(500, q.extraKm + 50) })}>
                Widen by 50 km
              </Link>
            )}
            <Link className="btn ghost sm" href={widen({ budgetMax: Math.round(q.budgetMax * 1.25) })}>
              Raise budget by 25%
            </Link>
            {why === "category" && (
              <Link className="btn ghost sm" href="/creators">
                Browse all creators
              </Link>
            )}
          </div>
        </EmptyState>
      ) : (
        <form action="/compare" method="get" className="stack">
          <input type="hidden" name="category" value={q.category} />
          <input type="hidden" name="date" value={q.date} />
          <input type="hidden" name="city" value={q.city} />
          <input type="hidden" name="q" value={query} />
          {res.newlyVerified.length > 0 && (
            <section className="stack" aria-labelledby="new-lane">
              <div className="stack-sm">
                <h2 id="new-lane">Newly verified</h2>
                <p className="muted">Verified in the last 30 days, with few reviews so far.</p>
              </div>
              <div className="grid lane">
                {res.newlyVerified.map((r) => card(r, res.items.indexOf(r)))}
              </div>
            </section>
          )}
          <section className="stack" aria-labelledby="ranked">
            <h2 id="ranked">Best matches</h2>
            <div className="grid">{res.items.map(card)}</div>
          </section>
          <div className="compare-bar">
            <span>Tick 2 or 3 creators to compare them side by side.</span>
            <Button variant="primary">Compare selected</Button>
          </div>
        </form>
      )}
      <small className="muted">
        Ranked by style, budget, distance, availability, rating and verification. Search took{" "}
        {(res.latencyMs / 1000).toFixed(2)} s.
      </small>
    </main>
  );
}
