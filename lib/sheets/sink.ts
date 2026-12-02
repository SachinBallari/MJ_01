import "server-only";
import { env } from "@/lib/env";
import { ensureTabs, replaceTab, sheetsConfig, upsertRows } from "./client";
import { excelConfig, excelEnsureTabs, excelReplaceTab, excelUpsertRows } from "./excel";

/** Where the mirror is written: a local Excel file (default when EXCEL_FILE_PATH is set) or Google Sheets. */
export function syncTarget() {
  const want = env.SYNC_TARGET ?? (env.EXCEL_FILE_PATH ? "excel" : "google");
  if (want === "excel") {
    const c = excelConfig();
    return {
      kind: "excel" as const,
      label: "Excel file",
      location: c.file ?? "",
      configured: c.configured,
      missing: c.missing,
      ensureTabs: excelEnsureTabs,
      upsertRows: excelUpsertRows,
      replaceTab: excelReplaceTab,
    };
  }
  const c = sheetsConfig();
  return {
    kind: "google" as const,
    label: "Google Sheets",
    location: c.id ? `https://docs.google.com/spreadsheets/d/${c.id}/edit` : "",
    configured: c.configured,
    missing: c.missing,
    ensureTabs: async () => void (await ensureTabs()),
    upsertRows,
    replaceTab,
  };
}
