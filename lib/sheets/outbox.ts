// Google Sheets outbox (Part 4). Callers never depend on this succeeding:
// a failure here must not block sign-up, login, booking or payment.
import { db } from "@/lib/prisma";

export type SyncEntity = "User" | "Creator" | "Booking" | "Payment" | "LoginAttempt";

export async function enqueueSync(entity: SyncEntity, id: string) {
  try {
    await db.sheetSyncJob.upsert({
      where: { entity_entityId: { entity, entityId: id } },
      update: { status: "PENDING", attempts: 0, nextAttemptAt: new Date(), lastError: null },
      create: { entity, entityId: id },
    });
  } catch (e) {
    console.error("sheets: enqueue failed", entity, id, e);
  }
}

/** Enqueue several entities at once; never throws. */
export async function enqueueMany(items: [SyncEntity, string | null | undefined][]) {
  await Promise.allSettled(items.filter(([, id]) => !!id).map(([e, id]) => enqueueSync(e, id!)));
}
