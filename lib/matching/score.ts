// Explainable matching (synopsis §6.3–6.4). Pure: no database, no clock
// unless passed in. Unit-tested in tests/unit/matching.test.ts.
import { z } from "zod";

// ---------- Inputs ----------
const listParam = z
  .union([z.string(), z.array(z.string())])
  .optional()
  .transform((v) =>
    (Array.isArray(v) ? v : v ? v.split(",") : [])
      .map((s) => s.trim())
      .filter(Boolean),
  );

export const criteriaSchema = z
  .object({
    category: z.string().trim().min(1, "Choose a category").max(80),
    eventType: z.string().trim().min(1, "Choose an event type").max(80),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose an event date"),
    start: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
      .optional()
      .or(z.literal("").transform(() => undefined)),
    hours: z.coerce.number().min(1).max(12).default(2),
    city: z.string().trim().min(1, "Choose a city").max(80),
    budgetMin: z.coerce.number().int().min(0, "Enter a minimum budget"),
    budgetMax: z.coerce.number().int().positive("Enter a maximum budget"),
    styles: listParam,
    notes: z.string().max(1000).optional().default(""),
    /** Extra km a client is willing to pay travel for (widen radius). */
    extraKm: z.coerce.number().int().min(0).max(500).optional().default(0),
  })
  .refine((v) => v.budgetMax >= v.budgetMin, {
    message: "Maximum budget must be at least the minimum",
    path: ["budgetMax"],
  });
export type Criteria = z.infer<typeof criteriaSchema>;

/** Criteria with the "no past dates" rule (needs today's IST date). */
export function parseCriteria(input: unknown, todayIst: string) {
  const r = criteriaSchema.safeParse(input);
  if (!r.success) return r;
  if (r.data.date < todayIst)
    return {
      success: false as const,
      error: new z.ZodError([
        { code: "custom", message: "Choose today or a future date", path: ["date"] },
      ]),
    };
  return r;
}

export function criteriaQuery(c: Partial<Criteria>) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(c)) {
    if (v === undefined || v === "" || (Array.isArray(v) && !v.length)) continue;
    if (k === "extraKm" && !v) continue;
    q.set(k, Array.isArray(v) ? v.join(",") : String(v));
  }
  return q.toString();
}

// ---------- Weights ----------
export const DEFAULT_WEIGHTS = { S: 0.3, B: 0.2, L: 0.2, A: 0.15, R: 0.1, V: 0.05 };
export type Weights = typeof DEFAULT_WEIGHTS;
export const weightsSchema = z
  .object({
    S: z.coerce.number().min(0).max(1),
    B: z.coerce.number().min(0).max(1),
    L: z.coerce.number().min(0).max(1),
    A: z.coerce.number().min(0).max(1),
    R: z.coerce.number().min(0).max(1),
    V: z.coerce.number().min(0).max(1),
  })
  .refine((w) => Math.abs(Object.values(w).reduce((a, b) => a + b, 0) - 1) < 0.001, {
    message: "Weights must add up to 1",
  });

// ---------- Candidate ----------
export type Candidate = {
  id: string;
  name: string;
  createdAt: Date;
  styles: string[];
  eventTypes: string[];
  city: string;
  radiusKm: number;
  ratingAvg: number;
  ratingCount: number;
  idVerified: boolean;
  phoneValid: boolean;
  portfolioCount: number;
  profileComplete: boolean;
  /** Lowest active service price in the category, in rupees. */
  price: number | null;
  /** Distance from the client's city in km; null if a city is unknown. */
  distanceKm: number | null;
  /** 0–1 of the requested window that is free. */
  freeFraction: number;
  /** e.g. "14 Dec, 4–8 PM" for the reason string. */
  windowLabel: string;
};

// ---------- Geometry ----------
export function haversineKm(
  a: { latitude: number; longitude: number },
  b: { latitude: number; longitude: number },
) {
  const rad = (d: number) => (d * Math.PI) / 180,
    dLat = rad(b.latitude - a.latitude),
    dLng = rad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

// ---------- Hard filters ----------
export type FilterReason = "availability" | "distance";
export function hardFilter(c: Candidate, q: Pick<Criteria, "extraKm">): FilterReason | null {
  if (c.freeFraction <= 0) return "availability";
  if (c.distanceKm === null || c.distanceKm > c.radiusKm + (q.extraKm ?? 0))
    return "distance";
  return null;
}

// ---------- Components (each 0–1) ----------
export function jaccard(a: string[], b: string[]) {
  const A = new Set(a.map((s) => s.toLowerCase())),
    B = new Set(b.map((s) => s.toLowerCase()));
  const inter = [...A].filter((x) => B.has(x)).length;
  const union = new Set([...A, ...B]).size;
  return union ? inter / union : 0;
}
export function scoreS(clientStyles: string[], creatorStyles: string[], eventType: string, creatorEvents: string[]) {
  const j = clientStyles.length ? jaccard(clientStyles, creatorStyles) : 0.5;
  const e = creatorEvents.some((x) => x.toLowerCase() === eventType.toLowerCase()) ? 1 : 0;
  return 0.6 * j + 0.4 * e;
}
export function scoreB(price: number | null, min: number, max: number) {
  if (price === null) return 0;
  if (price >= min && price <= max) return 1;
  if (price > max) return max > 0 ? Math.max(0, 1 - (price - max) / max) : 0;
  return 0.8;
}
export function scoreL(distanceKm: number | null, radiusKm: number, sameCity: boolean) {
  if (sameCity) return 1;
  if (distanceKm === null || radiusKm <= 0) return 0;
  return Math.max(0, Math.min(1, 1 - distanceKm / radiusKm));
}
export function scoreA(freeFraction: number) {
  return Math.max(0, Math.min(1, freeFraction));
}
export function scoreR(avg: number, n: number) {
  return (avg * n + 4.0 * 5) / (n + 5) / 5;
}
export function scoreV(c: Pick<Candidate, "idVerified" | "phoneValid" | "portfolioCount" | "profileComplete">) {
  return [c.idVerified, c.phoneValid, c.portfolioCount >= 6, c.profileComplete].filter(Boolean).length / 4;
}

export type Components = { S: number; B: number; L: number; A: number; R: number; V: number };

export function components(c: Candidate, q: Criteria): Components {
  return {
    S: scoreS(q.styles, c.styles, q.eventType, c.eventTypes),
    B: scoreB(c.price, q.budgetMin, q.budgetMax),
    L: scoreL(c.distanceKm, c.radiusKm + (q.extraKm ?? 0), c.city.toLowerCase() === q.city.toLowerCase()),
    A: scoreA(c.freeFraction),
    R: scoreR(c.ratingAvg, c.ratingCount),
    V: scoreV(c),
  };
}

export function totalScore(x: Components, w: Weights = DEFAULT_WEIGHTS) {
  return w.S * x.S + w.B * x.B + w.L * x.L + w.A * x.A + w.R * x.R + w.V * x.V;
}

// ---------- Reasons ----------
const inr = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");
const shootVerb = /photo|video|cinema|drone/i;

export function reasons(c: Candidate, q: Criteria, x: Components, w: Weights = DEFAULT_WEIGHTS) {
  const shared = c.styles.filter((s) => q.styles.some((t) => t.toLowerCase() === s.toLowerCase()));
  const byKey: Record<keyof Components, string> = {
    S: shared.length
      ? (shootVerb.test(q.category) ? "Shoots " : "Style: ") + shared.slice(0, 2).join(" & ")
      : x.S >= 0.4
        ? "Does " + q.eventType + " events"
        : "Offers " + q.category,
    B:
      c.price === null
        ? "Price on request"
        : c.price > q.budgetMax
          ? inr(c.price - q.budgetMax) + " over your budget"
          : c.price < q.budgetMin
            ? "Under your budget"
            : "Within your budget",
    L:
      c.city.toLowerCase() === q.city.toLowerCase()
        ? "Based in " + c.city
        : c.distanceKm === null
          ? "Travels to " + q.city
          : Math.round(c.distanceKm) + " km away",
    A:
      x.A >= 1
        ? "Available on " + c.windowLabel
        : "Free for " + Math.round(x.A * 100) + "% of your time",
    R: c.ratingCount
      ? "Rated " + c.ratingAvg.toFixed(1) + " (" + c.ratingCount + (c.ratingCount === 1 ? " review)" : " reviews)")
      : "New on TAGX",
    V: c.idVerified ? "Verified ID" : "Profile " + Math.round(x.V * 100) + "% complete",
  };
  return (Object.keys(byKey) as (keyof Components)[])
    .map((k) => ({ k, strength: x[k] * w[k], text: byKey[k] }))
    .sort((a, b) => b.strength - a.strength)
    .slice(0, 3)
    .map((r) => r.text);
}

// ---------- Ranking ----------
export type Ranked = Candidate & {
  score: number;
  matchPercent: number;
  parts: Components;
  reasons: string[];
  topStyle: string | null;
};

/** Never more than three consecutive results with the same top style. */
export function diversify<T extends { topStyle: string | null }>(sorted: T[], maxRun = 3): T[] {
  const pool = [...sorted],
    out: T[] = [];
  while (pool.length) {
    let idx = 0;
    const tail = out.slice(-maxRun);
    const run = tail.length === maxRun && tail.every((t) => t.topStyle && t.topStyle === tail[0].topStyle)
      ? tail[0].topStyle
      : null;
    if (run && pool[0].topStyle === run) {
      const j = pool.findIndex((c) => c.topStyle !== run);
      if (j > 0) idx = j;
    }
    out.push(pool.splice(idx, 1)[0]);
  }
  return out;
}

export function rank(candidates: Candidate[], q: Criteria, w: Weights = DEFAULT_WEIGHTS) {
  const removed: Record<FilterReason, number> = { availability: 0, distance: 0 };
  const kept: Ranked[] = [];
  for (const c of candidates) {
    const why = hardFilter(c, q);
    if (why) {
      removed[why]++;
      continue;
    }
    const parts = components(c, q);
    const score = totalScore(parts, w);
    kept.push({
      ...c,
      parts,
      score,
      matchPercent: Math.round(score * 100),
      reasons: reasons(c, q, parts, w),
      topStyle: c.styles[0] ?? null,
    });
  }
  kept.sort(
    (a, b) =>
      b.score - a.score ||
      b.parts.V - a.parts.V ||
      +b.createdAt - +a.createdAt,
  );
  return { ranked: diversify(kept), removed, considered: candidates.length };
}

/** Which filter left the client with no results (for the empty state). */
export function emptyReason(r: { removed: Record<FilterReason, number>; considered: number }) {
  if (!r.considered) return "category" as const;
  return r.removed.availability >= r.removed.distance ? ("availability" as const) : ("distance" as const);
}
