import "server-only";
import { after } from "next/server";
import { db } from "@/lib/prisma";
import { SheetsError } from "./errors";
import { syncTarget } from "./sink";
import { bookingRow, creatorRow, loginRow, paymentRow, userRow, type Cell, type Tab } from "./rows";
import type { SyncEntity } from "./outbox";

export const MAX_ATTEMPTS = 5;
const TAB_OF: Record<SyncEntity, Tab> = {
  User: "Users",
  Creator: "Creators",
  Booking: "Bookings",
  Payment: "Payments",
  LoginAttempt: "Login Activity",
};

/** Minutes until the next try after `attempts` failures: 1, 2, 4, 8… */
export const backoffMinutes = (attempts: number) => 2 ** Math.max(0, attempts - 1);

const userSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  status: true,
  phone: true,
  createdAt: true,
  lastLoginAt: true,
  onboardingCompletedAt: true,
  deletedAt: true,
  client: { select: { city: true } },
  creator: { select: { city: true } },
} as const;

async function loadRows(entity: SyncEntity, ids?: string[]): Promise<Map<string, Cell[]>> {
  const where = ids ? { id: { in: ids } } : {};
  const out = new Map<string, Cell[]>();
  if (entity === "User")
    for (const u of await db.user.findMany({ where, select: userSelect, orderBy: [{ role: "asc" }, { createdAt: "asc" }] }))
      out.set(u.id, userRow(u));
  if (entity === "Creator")
    for (const c of await db.creatorProfile.findMany({
      where: ids ? { userId: { in: ids } } : {},
      include: {
        user: { select: { name: true } },
        services: { where: { isActive: true }, select: { priceInPaise: true }, orderBy: { priceInPaise: "asc" }, take: 1 },
      },
      orderBy: { createdAt: "asc" },
    }))
      out.set(c.userId, creatorRow({ ...c, priceFromPaise: c.services[0]?.priceInPaise ?? c.priceMinInPaise }));
  if (entity === "Booking")
    for (const b of await db.booking.findMany({
      where,
      include: { client: { include: { user: { select: { email: true } } } }, creator: { select: { handle: true } } },
      orderBy: { createdAt: "asc" },
    }))
      out.set(b.id, bookingRow(b));
  if (entity === "Payment")
    for (const p of await db.payment.findMany({
      where,
      include: { booking: { select: { code: true } } },
      orderBy: { createdAt: "asc" },
    }))
      out.set(
        p.id,
        paymentRow({ ...p, paidAt: ["CAPTURED", "REFUNDED"].includes(p.status) ? p.updatedAt : null }),
      );
  if (entity === "LoginAttempt")
    for (const a of await db.loginAttempt.findMany({ where, orderBy: { createdAt: "asc" } }))
      out.set(a.id, loginRow(a));
  return out;
}

async function remember(key: string, value: object) {
  await db.platformSetting.upsert({
    where: { key },
    update: { value },
    create: { key, value },
  });
}

/** Process due outbox jobs, batched per tab. Safe to call often; never throws. */
export async function processSyncJobs(limit = 500) {
  const sink = syncTarget();
  if (!sink.configured) return { configured: false as const, done: 0, failed: 0, pending: 0 };
  const jobs = await db.sheetSyncJob.findMany({
    where: { status: "PENDING", nextAttemptAt: { lte: new Date() } },
    orderBy: { updatedAt: "asc" },
    take: limit,
  });
  let done = 0,
    failed = 0;
  if (jobs.length) {
    let setupError: SheetsError | null = null;
    try {
      await sink.ensureTabs();
    } catch (e) {
      setupError = e instanceof SheetsError ? e : new SheetsError(String(e), true);
    }
    const byEntity = new Map<SyncEntity, typeof jobs>();
    for (const j of jobs) byEntity.set(j.entity as SyncEntity, [...(byEntity.get(j.entity as SyncEntity) ?? []), j]);
    for (const [entity, group] of byEntity) {
      const ids = group.map((j) => j.entityId);
      try {
        if (setupError) throw setupError;
        const rows = await loadRows(entity, ids);
        await sink.upsertRows(TAB_OF[entity], [...rows.values()]);
        await db.sheetSyncJob.updateMany({
          where: { id: { in: group.map((j) => j.id) } },
          data: { status: "DONE", syncedAt: new Date(), lastError: null },
        });
        done += group.length;
      } catch (e) {
        const err = e instanceof SheetsError ? e : new SheetsError(String(e), true);
        for (const j of group) {
          const attempts = j.attempts + 1,
            dead = !err.retryable || attempts >= MAX_ATTEMPTS;
          if (dead) failed++;
          await db.sheetSyncJob.update({
            where: { id: j.id },
            data: {
              attempts,
              status: dead ? "FAILED" : "PENDING",
              lastError: err.message.slice(0, 500),
              nextAttemptAt: new Date(Date.now() + backoffMinutes(attempts) * 60000),
            },
          });
        }
      }
    }
  }
  const pending = await db.sheetSyncJob.count({ where: { status: "PENDING" } });
  await remember("sheetsLastRun", { at: new Date().toISOString(), done, failed, pending }).catch(() => {});
  return { configured: true as const, done, failed, pending };
}

/** Rebuild every tab from the database and clear the outbox. */
export async function resyncEverything() {
  const sink = syncTarget();
  if (!sink.configured) return { configured: false as const, rows: 0 };
  await sink.ensureTabs();
  let rows = 0;
  for (const entity of Object.keys(TAB_OF) as SyncEntity[]) {
    const all = [...(await loadRows(entity)).values()];
    await sink.replaceTab(TAB_OF[entity], all);
    rows += all.length;
  }
  await db.sheetSyncJob.updateMany({
    where: { status: { in: ["PENDING", "FAILED"] } },
    data: { status: "DONE", syncedAt: new Date(), lastError: null },
  });
  await remember("sheetsLastRun", { at: new Date().toISOString(), done: rows, failed: 0, pending: 0, full: true });
  return { configured: true as const, rows };
}

/** Process pending jobs after the response is sent, so pages never wait on Google. */
export function kickSync() {
  if (!syncTarget().configured) return;
  after(() => processSyncJobs(100).then(() => undefined, (e) => console.error("sheets: background sync failed", e)));
}
