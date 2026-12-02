import { db } from "./prisma";
import { releaseHolds } from "@/features/booking/transition";
import type { ListedCreator } from "./discovery";
import { dayKeys, slotsForDay } from "@/features/booking/slots";
export async function availableThisWeek(creators: ListedCreator[]) {
  await releaseHolds();
  const now = new Date(),
    busy = await db.booking.findMany({
      where: {
        creatorId: { in: creators.map((c) => c.id) },
        endAt: { gte: now },
        startAt: { lt: new Date(+now + 7 * 86400000) },
      },
    });
  const days = dayKeys(now, 7);
  return new Set(
    creators
      .filter((c) =>
        c.services.some((s) =>
          days.some(
            (d) =>
              slotsForDay(
                d,
                s.durationMinutes,
                c.rules,
                c.exceptions,
                busy.filter((b) => b.creatorId === c.id),
                now,
              ).length > 0,
          ),
        ),
      )
      .map((c) => c.id),
  );
}
