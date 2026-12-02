import { cache } from "react";
import { db } from "./prisma";
import { haversineKm } from "./matching/score";

/** All cities, Karnataka first (rank 0), then alphabetical. */
export const getCities = cache(() =>
  db.city.findMany({ orderBy: [{ rank: "asc" }, { name: "asc" }] }),
);

export type CityRow = Awaited<ReturnType<typeof getCities>>[number];

/** Distance in km between two city names; null if either is unknown. */
export function cityDistance(cities: CityRow[], a: string, b: string) {
  const find = (n: string) => cities.find((c) => c.name.toLowerCase() === n.trim().toLowerCase());
  const x = find(a),
    y = find(b);
  if (!x || !y) return null;
  return x === y ? 0 : haversineKm(x, y);
}
