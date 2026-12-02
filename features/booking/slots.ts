import { addMinutes } from "date-fns";
import { fromZonedTime } from "date-fns-tz";
import { ist, zone } from "@/lib/format";
type Rule = { weekday: number; startMinute: number; endMinute: number };
type Exception = {
  date: Date;
  isBlocked: boolean;
  startMinute: number | null;
  endMinute: number | null;
};
export type Busy = {
  startAt: Date;
  endAt: Date;
  status: string;
  holdExpiresAt: Date | null;
  requestExpiresAt?: Date | null;
  quoteValidUntil?: Date | null;
};

/** Whether a booking still occupies its slot at `now`. Expiry is applied lazily. */
export function occupiesSlot(v: Busy, now = new Date()) {
  switch (v.status) {
    case "CANCELLED":
    case "REFUNDED":
    case "DECLINED":
    case "EXPIRED":
      return false;
    case "PENDING_PAYMENT":
      return v.holdExpiresAt !== null && v.holdExpiresAt > now;
    case "REQUESTED":
      return !v.requestExpiresAt || v.requestExpiresAt > now;
    case "QUOTED":
      return !v.quoteValidUntil || v.quoteValidUntil > now;
    default:
      return true;
  }
}

/** Working ranges (minutes after IST midnight) for one IST day. */
export function dayRanges(day: string, rules: Rule[], exceptions: Exception[]) {
  const weekday = new Date(day + "T00:00:00Z").getUTCDay();
  const ex = exceptions.filter((v) => v.date.toISOString().slice(0, 10) === day);
  if (ex.some((v) => v.isBlocked)) return [];
  return rules
    .filter((r) => r.weekday === weekday)
    .map((r) => [r.startMinute, r.endMinute] as [number, number])
    .concat(
      ex
        .filter((x) => x.startMinute !== null && x.endMinute !== null)
        .map((x) => [x.startMinute!, x.endMinute!] as [number, number]),
    );
}

export function slotsForDay(
  day: string,
  duration: number,
  rules: Rule[],
  exceptions: Exception[],
  bookings: Busy[],
  now = new Date(),
) {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
    !Number.isInteger(duration) ||
    duration <= 0
  )
    return [];
  const midnight = fromZonedTime(day + "T00:00:00", zone);
  const starts = new Set<string>();
  for (const [a, b] of dayRanges(day, rules, exceptions))
    for (let m = a; m + duration <= b; m += duration) {
      const start = addMinutes(midnight, m),
        end = addMinutes(start, duration);
      if (
        start <= now ||
        bookings.some(
          (v) => occupiesSlot(v, now) && v.startAt < end && v.endAt > start,
        )
      )
        continue;
      starts.add(start.toISOString());
    }
  return [...starts].sort();
}

/**
 * Fraction (0–1) of the requested IST window [from, to) minutes that the
 * creator has working hours for and no active booking or hold.
 */
export function freeFraction(
  day: string,
  from: number,
  to: number,
  rules: Rule[],
  exceptions: Exception[],
  bookings: Busy[],
  now = new Date(),
) {
  if (to <= from) return 0;
  const midnight = +fromZonedTime(day + "T00:00:00", zone);
  const minuteOf = (d: Date) => (+d - midnight) / 60000;
  const ranges = dayRanges(day, rules, exceptions);
  const busy = bookings
    .filter((b) => occupiesSlot(b, now))
    .map((b) => [minuteOf(b.startAt), minuteOf(b.endAt)]);
  let free = 0;
  for (let m = from; m < to; m++) {
    const working = ranges.some(([a, b]) => m >= a && m < b);
    const taken = busy.some(([a, b]) => m >= a && m < b);
    const past = midnight + m * 60000 <= +now;
    if (working && !taken && !past) free++;
  }
  return free / (to - from);
}

export const dayKeys = (now = new Date(), n = 14) =>
  Array.from({ length: n }, (_, i) =>
    ist(new Date(+now + i * 86400000), "yyyy-MM-dd"),
  );
