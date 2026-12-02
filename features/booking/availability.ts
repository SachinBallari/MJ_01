import { db } from "@/lib/prisma";
import { releaseHolds } from "./transition";
import { slotsForDay, dayKeys } from "@/features/booking/slots";
import { publicCreator } from "@/lib/discovery";
/** The latest day a client may request (requests further out are refused). */
export const MAX_DAYS_AHEAD = 365;
export function requestableDay(day: string, now = new Date()) {
  const today = dayKeys(now, 1)[0];
  const max = new Date(+new Date(today + "T00:00:00Z") + MAX_DAYS_AHEAD * 86400000).toISOString().slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(day) && day >= today && day <= max;
}
/** Two weeks of slots, plus `wantDay` (e.g. the event date from /find) if it is later. */
export async function availability(handle: string, wantDay?: string) {
  const c = await db.creatorProfile.findFirst({
    where: { ...publicCreator, handle },
    include: {
      rules: true,
      exceptions: true,
      user: { select: { name: true, avatarUrl: true } },
      services: { where: { isActive: true }, orderBy: { order: "asc" } },
    },
  });
  if (!c) return null;
  await releaseHolds(c.id);
  const bookings = await db.booking.findMany({
    where: {
      creatorId: c.id,
      endAt: { gte: new Date() },
      startAt: {
        lte: new Date(
          Math.max(Date.now() + 15 * 86400000, wantDay ? +new Date(wantDay + "T23:59:59+05:30") : 0),
        ),
      },
    },
  });
  const days = dayKeys();
  if (wantDay && requestableDay(wantDay) && !days.includes(wantDay)) days.push(wantDay);
  return {
    c,
    days,
    slots: Object.fromEntries(
      c.services.map((s) => [
        s.id,
        Object.fromEntries(
          days.map((day) => [
            day,
            slotsForDay(
              day,
              s.durationMinutes,
              c.rules,
              c.exceptions,
              bookings,
            ),
          ]),
        ),
      ]),
    ),
  };
}
