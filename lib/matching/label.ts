import { ist } from "@/lib/format";
import type { Criteria } from "./score";

/** Short label for a search, e.g. "Photographer · Wedding · 14 Dec · Bengaluru". */
export function searchLabel(q: Pick<Criteria, "category" | "eventType" | "date" | "city">) {
  return [q.category, q.eventType, ist(q.date + "T12:00:00+05:30", "d MMM"), q.city].join(" · ");
}
