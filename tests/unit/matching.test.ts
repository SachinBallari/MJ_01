import { describe, expect, it } from "vitest";
import {
  type Candidate,
  criteriaSchema,
  diversify,
  emptyReason,
  haversineKm,
  jaccard,
  parseCriteria,
  rank,
  scoreB,
  scoreL,
  scoreR,
  scoreV,
  totalScore,
  DEFAULT_WEIGHTS,
  weightsSchema,
} from "@/lib/matching/score";

const q = criteriaSchema.parse({
  category: "Photography",
  eventType: "Wedding",
  date: "2026-12-14",
  start: "16:00",
  hours: 4,
  city: "Bengaluru",
  budgetMin: 20000,
  budgetMax: 40000,
  styles: "Candid,Cinematic",
});

const base: Candidate = {
  id: "a",
  name: "A",
  createdAt: new Date("2026-01-01"),
  styles: ["Candid", "Cinematic"],
  eventTypes: ["Wedding"],
  city: "Bengaluru",
  radiusKm: 50,
  ratingAvg: 4.8,
  ratingCount: 12,
  idVerified: true,
  phoneValid: true,
  portfolioCount: 8,
  profileComplete: true,
  price: 30000,
  distanceKm: 0,
  freeFraction: 1,
  windowLabel: "14 Dec, 4–8 PM",
};
const mk = (o: Partial<Candidate>): Candidate => ({ ...base, ...o });

describe("criteria", () => {
  it("parses comma lists and rejects max < min", () => {
    expect(q.styles).toEqual(["Candid", "Cinematic"]);
    expect(criteriaSchema.safeParse({ ...q, budgetMin: 5, budgetMax: 1 }).success).toBe(false);
  });
  it("rejects past dates", () => {
    expect(parseCriteria({ ...q, styles: "" }, "2026-12-15").success).toBe(false);
    expect(parseCriteria({ ...q, styles: "" }, "2026-12-14").success).toBe(true);
  });
  it("weights must sum to 1", () => {
    expect(weightsSchema.safeParse(DEFAULT_WEIGHTS).success).toBe(true);
    expect(weightsSchema.safeParse({ ...DEFAULT_WEIGHTS, S: 0.5 }).success).toBe(false);
  });
});

describe("components", () => {
  it("jaccard", () => {
    expect(jaccard(["a", "b"], ["B", "c"])).toBeCloseTo(1 / 3);
    expect(jaccard([], [])).toBe(0);
  });
  it("budget: inside 1, under 0.8, over decays", () => {
    expect(scoreB(30000, 20000, 40000)).toBe(1);
    expect(scoreB(10000, 20000, 40000)).toBe(0.8);
    expect(scoreB(50000, 20000, 40000)).toBeCloseTo(0.75);
    expect(scoreB(null, 0, 1)).toBe(0);
  });
  it("location", () => {
    expect(scoreL(0, 50, true)).toBe(1);
    expect(scoreL(25, 50, false)).toBe(0.5);
    expect(scoreL(null, 50, false)).toBe(0);
  });
  it("rating is Bayesian toward 4.0 with 5 virtual reviews", () => {
    expect(scoreR(0, 0)).toBeCloseTo(0.8);
    expect(scoreR(5, 100)).toBeGreaterThan(scoreR(5, 1));
  });
  it("verification counts four signals", () => {
    expect(scoreV(base)).toBe(1);
    expect(scoreV(mk({ idVerified: false, portfolioCount: 3 }))).toBe(0.5);
  });
  it("ideal candidate scores 1 on every part except the smoothed rating", () => {
    const { ranked } = rank([base], q);
    const p = ranked[0].parts;
    expect([p.S, p.B, p.L, p.A, p.V]).toEqual([1, 1, 1, 1, 1]);
    expect(ranked[0].score).toBeCloseTo(0.9 + 0.1 * p.R);
    expect(totalScore(p)).toBeCloseTo(ranked[0].score);
    expect(ranked[0].matchPercent).toBe(99);
  });
  it("haversine Bengaluru–Mysuru ≈ 128 km", () => {
    const d = haversineKm({ latitude: 12.9716, longitude: 77.5946 }, { latitude: 12.2958, longitude: 76.6394 });
    expect(d).toBeGreaterThan(120);
    expect(d).toBeLessThan(135);
  });
});

describe("rank", () => {
  it("applies hard filters and reports why", () => {
    const r = rank(
      [mk({ id: "busy", freeFraction: 0 }), mk({ id: "far", distanceKm: 200 }), mk({ id: "ok" })],
      q,
    );
    expect(r.ranked.map((x) => x.id)).toEqual(["ok"]);
    expect(r.removed).toEqual({ availability: 1, distance: 1 });
  });
  it("extraKm widens the radius", () => {
    const r = rank([mk({ distanceKm: 70, city: "Mysuru" })], { ...q, extraKm: 30 });
    expect(r.ranked).toHaveLength(1);
  });
  it("orders by score, then verification, then newest", () => {
    const r = rank(
      [
        mk({ id: "old", createdAt: new Date("2025-01-01") }),
        mk({ id: "new", createdAt: new Date("2026-06-01") }),
        mk({ id: "cheap-unverified", idVerified: false }),
        mk({ id: "over", price: 60000 }),
      ],
      q,
    );
    expect(r.ranked.map((x) => x.id)).toEqual(["new", "old", "cheap-unverified", "over"]);
  });
  it("gives readable reasons", () => {
    const [top] = rank([base], q).ranked;
    expect(top.reasons).toHaveLength(3);
    expect(top.reasons[0]).toBe("Shoots Candid & Cinematic");
    const [far] = rank([mk({ city: "Mysuru", distanceKm: 12, price: 45000, ratingCount: 0 })], q).ranked;
    expect(far.reasons.join("|")).toMatch(/Shoots/);
  });
  it("empty reason", () => {
    expect(emptyReason({ considered: 0, removed: { availability: 0, distance: 0 } })).toBe("category");
    expect(emptyReason({ considered: 3, removed: { availability: 1, distance: 2 } })).toBe("distance");
  });
});

describe("diversify", () => {
  it("never shows more than three of the same top style in a row", () => {
    const xs = ["C", "C", "C", "C", "C", "T"].map((s, i) => ({ id: i, topStyle: s }));
    const out = diversify(xs).map((x) => x.topStyle);
    expect(out).toEqual(["C", "C", "C", "T", "C", "C"]);
  });
  it("keeps order when nothing else is available", () => {
    const xs = ["C", "C", "C", "C"].map((s, i) => ({ id: i, topStyle: s }));
    expect(diversify(xs).map((x) => x.id)).toEqual([0, 1, 2, 3]);
  });
});
