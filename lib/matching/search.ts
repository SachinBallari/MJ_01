import "server-only";
import { Prisma } from "@prisma/client";
import { fromZonedTime } from "date-fns-tz";
import { db } from "@/lib/prisma";
import { settings } from "@/lib/settings";
import { getCities, cityDistance } from "@/lib/cities";
import { publicCreator } from "@/lib/discovery";
import { ist, zone } from "@/lib/format";
import { isValidStoredPhone } from "@/lib/validation/phone";
import { type Busy, freeFraction } from "@/features/booking/slots";
import { type Candidate, type Criteria, rank } from "./score";

const NEW_DAYS = 30;
const NEW_MAX_REVIEWS = 3;

export const matchInclude = {
  user: { select: { name: true, avatarUrl: true, phone: true } },
  services: { where: { isActive: true }, orderBy: { priceInPaise: "asc" as const } },
  portfolio: { where: { isHidden: false }, orderBy: { order: "asc" as const } },
  rules: true,
  exceptions: true,
} satisfies Prisma.CreatorProfileInclude;
export type MatchCreator = Prisma.CreatorProfileGetPayload<{ include: typeof matchInclude }>;
type WithBookings = MatchCreator & { bookings: Busy[] };

const lc = (s: string) => s.trim().toLowerCase();

export function profileComplete(c: Pick<MatchCreator, "headline" | "bio" | "city" | "eventTypes" | "styles" | "services">) {
  return !!(c.headline && c.bio.length >= 40 && c.city && c.eventTypes.length && c.styles.length && c.services.length);
}

/** The requested window in IST minutes after midnight; whole day if no start time. */
export function requestedWindow(q: Pick<Criteria, "start" | "hours">) {
  const len = Math.round(q.hours * 60);
  if (!q.start) return null;
  const [h, m] = q.start.split(":").map(Number);
  const from = h * 60 + m;
  return { from, to: Math.min(from + len, 24 * 60) };
}

/** Best free fraction for `hours` on the day; checks 30-minute steps when no start time is given. */
function bestWindow(c: WithBookings, q: Criteria, now: Date) {
  const w = requestedWindow(q);
  const at = (from: number, to: number) =>
    freeFraction(q.date, from, to, c.rules, c.exceptions, c.bookings, now);
  if (w) return { ...w, free: at(w.from, w.to) };
  const len = Math.round(q.hours * 60);
  let best = { from: 0, to: len, free: 0 };
  for (let from = 6 * 60; from + len <= 23 * 60; from += 30) {
    const free = at(from, from + len);
    if (free > best.free) best = { from, to: from + len, free };
    if (free >= 1) break;
  }
  return best;
}

const clock = (min: number) => {
  const h = Math.floor(min / 60) % 24,
    m = min % 60,
    h12 = h % 12 || 12;
  return h12 + (m ? ":" + String(m).padStart(2, "0") : "");
};
export function windowLabel(date: string, from: number, to: number) {
  const day = ist(fromZonedTime(date + "T12:00:00", zone), "d MMM");
  const suf = (min: number) => (Math.floor(min / 60) % 24 < 12 ? " AM" : " PM");
  const sameHalf = suf(from) === suf(to);
  return `${day}, ${clock(from)}${sameHalf ? "" : suf(from)}–${clock(to)}${suf(to)}`;
}

/** Lowest active price in the category, in rupees; falls back to the profile price range. */
function priceFor(c: MatchCreator, category: string) {
  const s = c.services.find((x) => lc(x.category) === lc(category));
  if (s) return s.priceInPaise / 100;
  return c.priceMinInPaise != null ? c.priceMinInPaise / 100 : null;
}

export function toCandidate(
  c: WithBookings,
  q: Criteria,
  distanceKm: number | null,
  now: Date,
): Candidate {
  const win = bestWindow(c, q, now);
  return {
    id: c.id,
    name: c.user.name,
    createdAt: c.approvedAt ?? c.createdAt,
    styles: c.styles,
    eventTypes: c.eventTypes,
    city: c.city,
    radiusKm: c.radiusKm,
    ratingAvg: c.ratingAvg,
    ratingCount: c.ratingCount,
    idVerified: !!c.idVerifiedAt,
    phoneValid: isValidStoredPhone(c.user.phone),
    portfolioCount: c.portfolio.length,
    profileComplete: profileComplete(c),
    price: priceFor(c, q.category),
    distanceKm,
    freeFraction: win.free,
    windowLabel: windowLabel(q.date, win.from, win.to),
  };
}

export function isNewlyVerified(c: { verifiedAt: Date | null; approvedAt: Date | null; ratingCount: number }, now = new Date()) {
  const since = c.verifiedAt ?? c.approvedAt;
  return !!since && +now - +since <= NEW_DAYS * 86400000 && c.ratingCount < NEW_MAX_REVIEWS;
}

export async function searchCreators(
  q: Criteria,
  viewer: { id: string; recommendationConsent: boolean } | null,
  now = new Date(),
) {
  const t0 = performance.now();
  const dayStart = fromZonedTime(q.date + "T00:00:00", zone),
    dayEnd = new Date(+dayStart + 86400000);
  const [cfg, cities, rows] = await Promise.all([
    settings(),
    getCities(),
    db.creatorProfile.findMany({
      where: {
        ...publicCreator,
        OR: [
          { categories: { has: q.category } },
          { services: { some: { isActive: true, category: { equals: q.category, mode: "insensitive" } } } },
        ],
      },
      include: {
        ...matchInclude,
        bookings: {
          where: { startAt: { lt: dayEnd }, endAt: { gt: dayStart } },
          select: {
            startAt: true,
            endAt: true,
            status: true,
            holdExpiresAt: true,
            requestExpiresAt: true,
            quoteValidUntil: true,
          },
        },
      },
    }),
  ]);
  const candidates = rows.map((c) => toCandidate(c, q, cityDistance(cities, q.city, c.city), now));
  const result = rank(candidates, q, cfg.matchWeights);
  const byId = new Map(rows.map((r) => [r.id, r]));
  const items = result.ranked.map((r) => ({ ...r, creator: byId.get(r.id)! }));
  const newlyVerified = items.filter((i) => isNewlyVerified(i.creator, now)).slice(0, 6);
  const latencyMs = Math.round(performance.now() - t0);

  // Consented users: full criteria + ranked ids. Everyone else: aggregates only.
  const consented = !!viewer?.recommendationConsent;
  const event = await db.matchEvent.create({
    data: {
      userId: consented ? viewer!.id : null,
      consented,
      criteria: consented ? (q as unknown as Prisma.InputJsonValue) : Prisma.JsonNull,
      rankedIds: consented ? items.slice(0, 10).map((i) => i.id) : [],
      resultCount: items.length,
      latencyMs,
    },
    select: { id: true },
  });

  return {
    items,
    newlyVerified,
    removed: result.removed,
    considered: result.considered,
    latencyMs,
    matchEventId: consented ? event.id : null,
  };
}
export type SearchResult = Awaited<ReturnType<typeof searchCreators>>;
export type ResultItem = SearchResult["items"][number];

/** Consented outcome logging: VIEW, SHORTLIST, REQUEST, PAID. Silent no-op without an event. */
export async function logOutcome(
  matchEventId: string | null | undefined,
  type: "VIEW" | "SHORTLIST" | "REQUEST" | "PAID",
  creatorId?: string,
  position?: number,
) {
  if (!matchEventId) return;
  const ev = await db.matchEvent.findUnique({ where: { id: matchEventId }, select: { consented: true, rankedIds: true } });
  if (!ev?.consented) return;
  const pos = position ?? (creatorId ? ev.rankedIds.indexOf(creatorId) : -1);
  await db.matchOutcome.create({
    data: { matchEventId, type, creatorId, position: pos >= 0 ? pos : null },
  });
}
