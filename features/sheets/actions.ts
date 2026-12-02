"use server";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/rbac";
import { db } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { processSyncJobs, resyncEverything } from "@/lib/sheets/worker";

export async function syncNow() {
  const a = await requireRole("ADMIN");
  try {
    const r = await processSyncJobs(1000);
    if (!r.configured) return { error: "Data export is not configured yet" };
    await db.$transaction((tx) => audit(tx, a.id, "SHEETS_SYNC", "Sheet", "mirror", { ...r }));
    revalidatePath("/admin/data-sync");
    return r.failed
      ? { error: `${r.done} synced, ${r.failed} failed. See the errors below.` }
      : { success: `${r.done} change(s) synced${r.pending ? `, ${r.pending} still waiting to retry` : ""}` };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Sync failed" };
  }
}

export async function resyncAll() {
  const a = await requireRole("ADMIN");
  try {
    const r = await resyncEverything();
    if (!r.configured) return { error: "Data export is not configured yet" };
    await db.$transaction((tx) => audit(tx, a.id, "SHEETS_RESYNC", "Sheet", "mirror", { rows: r.rows }));
    revalidatePath("/admin/data-sync");
    return { success: `Rebuilt all tabs: ${r.rows} rows written` };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Resync failed" };
  }
}
