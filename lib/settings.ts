import { db } from "./prisma";
import { categories, eventTypes, styleTags } from "./format";
import { DEFAULT_WEIGHTS, weightsSchema } from "./matching/score";
export async function settings() {
  const list = await db.platformSetting.findMany();
  const v = Object.fromEntries(list.map((s) => [s.key, s.value]));
  return {
    eventTypes: Array.isArray(v.eventTypes) ? v.eventTypes.map(String) : eventTypes,
    styleTags: Array.isArray(v.styleTags) ? v.styleTags.map(String) : styleTags,
    commissionPercent: Number(v.commissionPercent ?? 10),
    taxPercent: Number(v.taxPercent ?? 18),
    holdMinutes: Number(v.holdMinutes ?? 10),
    cancellationWindowHours: Number(v.cancellationWindowHours ?? 24),
    categories: Array.isArray(v.categories)
      ? v.categories.map(String)
      : categories,
    matchWeights: (() => {
      const r = weightsSchema.safeParse(v.matchWeights);
      return r.success ? r.data : DEFAULT_WEIGHTS;
    })(),
  };
}
