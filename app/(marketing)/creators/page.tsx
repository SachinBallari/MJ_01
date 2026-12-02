import { PriceFilter } from "@/features/creators/components/price-filter";
import { availableThisWeek } from "@/lib/discovery-week";
import Link from "next/link";
import { z } from "zod";
import { listedCreators } from "@/lib/discovery";
import { settings } from "@/lib/settings";
import { CreatorCard } from "@/features/creators/components/creator-card";
import { Button, Card, EmptyState } from "@/components/ui";
export const metadata = { title: "Discover creators" };
const filters = z.object({
  q: z.string().max(100).catch(""),
  category: z.string().max(100).catch(""),
  city: z.string().max(100).catch(""),
  price: z.coerce.number().min(0).max(1000000).catch(1000000),
  rating: z.coerce.number().min(0).max(5).catch(0),
  week: z.string().optional(),
  sort: z.enum(["recommended", "low", "high", "rating"]).catch("recommended"),
  page: z.coerce.number().int().min(1).catch(1),
});
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const raw = await searchParams,
    s = filters.parse(raw),
    [all, config] = await Promise.all([listedCreators(), settings()]);
  const available = s.week ? await availableThisWeek(all) : null;
  const found = all.filter(
    (c) =>
      (!s.q ||
        [c.user.name, c.headline, c.city, ...c.categories]
          .join(" ")
          .toLowerCase()
          .includes(s.q.toLowerCase())) &&
      (!s.city || c.city === s.city) &&
      (!s.category || c.categories.includes(s.category)) &&
      c.ratingAvg >= s.rating &&
      c.services.some((t) => t.priceInPaise <= s.price * 100) &&
      (!available || available.has(c.id)),
  );
  if (s.sort === "low" || s.sort === "high")
    found.sort(
      (a, b) =>
        (a.services[0].priceInPaise - b.services[0].priceInPaise) *
        (s.sort === "low" ? 1 : -1),
    );
  if (s.sort === "rating") found.sort((a, b) => b.ratingAvg - a.ratingAvg);
  const pages = Math.ceil(found.length / 8),
    page = Math.min(s.page, pages || 1);
  return (
    <main className="wrap stack">
      <div className="eyebrow">The directory</div>
      <h1>Discover creators</h1>
      <Card>
        <form className="filters">
          <label>
            Search
            <input
              name="q"
              defaultValue={s.q}
              placeholder="Name, style or city"
            />
          </label>
          <label>
            Category
            <select name="category" defaultValue={s.category}>
              <option value="">All categories</option>
              {config.categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label>
            City
            <select name="city" defaultValue={s.city}>
              <option value="">All cities</option>
              {Array.from(new Set(all.map((c) => c.city))).map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <PriceFilter
            initial={s.price}
            max={Math.max(
              25000,
              ...all.flatMap((c) =>
                c.services.map((v) => Math.ceil(v.priceInPaise / 10000) * 100),
              ),
            )}
          />
          <label>
            Rating
            <select name="rating" defaultValue={s.rating}>
              <option value="0">Any rating</option>
              <option value="4">4 and up</option>
              <option value="4.5">4.5 and up</option>
            </select>
          </label>
          <label>
            Sort
            <select name="sort" defaultValue={s.sort}>
              <option value="recommended">Recommended</option>
              <option value="low">Price ascending</option>
              <option value="high">Price descending</option>
              <option value="rating">Highest rating</option>
            </select>
          </label>
          <label className="row">
            <input type="checkbox" name="week" defaultChecked={!!s.week} />
            Available this week
          </label>
          <Button>Apply filters</Button>
        </form>
      </Card>
      <p>{found.length} creators</p>
      <div className="grid">
        {found.slice((page - 1) * 8, page * 8).map((c) => (
          <CreatorCard key={c.id} c={c} />
        ))}
      </div>
      {!found.length && (
        <EmptyState title="No matching creators">
          <Link href="/creators">Clear filters</Link>
        </EmptyState>
      )}
      <nav className="row">
        {Array.from({ length: pages }, (_, i) => (
          <Link
            className={"chip " + (page === i + 1 ? "selected" : "")}
            key={i}
            href={"?" + new URLSearchParams({ ...raw, page: String(i + 1) })}
          >
            {i + 1}
          </Link>
        ))}
      </nav>
    </main>
  );
}
