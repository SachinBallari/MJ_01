import Link from "next/link";
import { Button, Card } from "@/components/ui";
import { settings } from "@/lib/settings";
import { getCities } from "@/lib/cities";
import { ist } from "@/lib/format";
import { currentUser } from "@/lib/rbac";

export const metadata = {
  title: "Find talent",
  description: "Tell us about your event and get creators ranked for your date, budget, city and style.",
};

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const many = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v : v ? v.split(",") : []).filter(Boolean);

export default async function Page({ searchParams }: { searchParams: Promise<SP> }) {
  const [sp, cfg, cities, u] = await Promise.all([searchParams, settings(), getCities(), currentUser()]);
  const today = ist(new Date(), "yyyy-MM-dd");
  const styles = many(sp.styles);
  const defaultCity = one(sp.city) || u?.client?.city || "";
  const karnataka = cities.filter((c) => c.rank === 0),
    other = cities.filter((c) => c.rank !== 0);
  return (
    <main className="wrap stack find-page">
      <header className="stack-sm">
        <div className="eyebrow">Find talent</div>
        <h1>Tell us about your event</h1>
        <p className="muted">
          We rank creators who are free on your date, work in your city and fit your budget, and
          show why each one matches.
        </p>
      </header>
      <form action="/find/results" method="get" className="find-form stack">
        <Card className="stack">
          <h2 className="find-step">
            <span aria-hidden="true">1</span> What do you need?
          </h2>
          <div className="find-grid">
            <label>
              Category
              <select name="category" required defaultValue={one(sp.category)}>
                <option value="" disabled>
                  Choose a category
                </option>
                {cfg.categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label>
              Event type
              <select name="eventType" required defaultValue={one(sp.eventType)}>
                <option value="" disabled>
                  Choose an event type
                </option>
                {cfg.eventTypes.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
          </div>
        </Card>
        <Card className="stack">
          <h2 className="find-step">
            <span aria-hidden="true">2</span> When and where?
          </h2>
          <div className="find-grid">
            <label>
              Event date
              <input type="date" name="date" required min={today} defaultValue={one(sp.date)} />
            </label>
            <label>
              Start time (optional)
              <input type="time" name="start" step={1800} defaultValue={one(sp.start)} />
            </label>
            <label>
              Duration
              <select name="hours" defaultValue={one(sp.hours) || "2"}>
                {[1, 2, 3, 4, 5, 6, 8, 10, 12].map((h) => (
                  <option key={h} value={h}>
                    {h} {h === 1 ? "hour" : "hours"}
                  </option>
                ))}
              </select>
            </label>
            <label>
              City
              <select name="city" required defaultValue={defaultCity}>
                <option value="" disabled>
                  Choose a city
                </option>
                <optgroup label="Karnataka">
                  {karnataka.map((c) => (
                    <option key={c.name}>{c.name}</option>
                  ))}
                </optgroup>
                <optgroup label="Other cities">
                  {other.map((c) => (
                    <option key={c.name}>{c.name}</option>
                  ))}
                </optgroup>
              </select>
            </label>
          </div>
        </Card>
        <Card className="stack">
          <h2 className="find-step">
            <span aria-hidden="true">3</span> Budget
          </h2>
          <div className="find-grid">
            <label>
              Minimum (₹)
              <input
                type="number"
                name="budgetMin"
                inputMode="numeric"
                min={0}
                step={500}
                required
                defaultValue={one(sp.budgetMin) || "5000"}
              />
            </label>
            <label>
              Maximum (₹)
              <input
                type="number"
                name="budgetMax"
                inputMode="numeric"
                min={500}
                step={500}
                required
                defaultValue={one(sp.budgetMax) || "25000"}
              />
            </label>
          </div>
          <small className="muted">For the creator&apos;s fee. The platform fee and GST are shown at checkout.</small>
        </Card>
        <Card className="stack">
          <h2 className="find-step">
            <span aria-hidden="true">4</span> Style and notes (optional)
          </h2>
          <fieldset className="style-picks">
            <legend>Styles you like</legend>
            <div className="row">
              {cfg.styleTags.map((s) => (
                <label key={s} className="chip check-chip">
                  <input type="checkbox" name="styles" value={s} defaultChecked={styles.includes(s)} />
                  {s}
                </label>
              ))}
            </div>
          </fieldset>
          <label>
            Notes for creators
            <textarea
              name="notes"
              maxLength={1000}
              placeholder="Venue, number of guests, must-have shots"
              defaultValue={one(sp.notes)}
            />
          </label>
        </Card>
        <div className="row">
          <Button variant="primary" size="lg">
            Show matches
          </Button>
          <Link className="text-link" href="/creators">
            Browse all creators instead
          </Link>
        </div>
      </form>
    </main>
  );
}
