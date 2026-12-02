import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import ExcelJS from "exceljs";
import { env } from "@/lib/env";
import { TABS, type Cell, type Tab } from "./rows";
import { SheetsError } from "./errors";

export function excelConfig() {
  const file = env.EXCEL_FILE_PATH?.trim();
  return { configured: !!file, missing: file ? [] : ["EXCEL_FILE_PATH"], file };
}

// One writer at a time inside this process; the workbook is read, changed and saved whole.
let chain: Promise<unknown> = Promise.resolve();
function locked<T>(fn: () => Promise<T>): Promise<T> {
  const run = chain.then(fn, fn);
  chain = run.catch(() => undefined);
  return run;
}

function wrap(e: unknown): SheetsError {
  const code = (e as NodeJS.ErrnoException)?.code;
  if (code === "EBUSY" || code === "EPERM" || code === "EACCES")
    return new SheetsError("The Excel file is open or locked. Close it in Excel and sync again.", true);
  if (e instanceof SheetsError) return e;
  return new SheetsError(e instanceof Error ? e.message : String(e), true);
}

async function load(file: string) {
  const wb = new ExcelJS.Workbook();
  try {
    await fs.access(file);
    await wb.xlsx.readFile(file);
  } catch (e) {
    if ((e as NodeJS.ErrnoException)?.code !== "ENOENT") throw e;
  }
  return wb;
}

/** Write to a temp file then rename, so a crash never leaves a half-written workbook. */
async function save(wb: ExcelJS.Workbook, file: string) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmp = file + ".tmp-" + process.pid + ".xlsx";
  await wb.xlsx.writeFile(tmp);
  try {
    await fs.rename(tmp, file);
  } catch (e) {
    await fs.rm(tmp, { force: true });
    throw e;
  }
}

function sheet(wb: ExcelJS.Workbook, tab: Tab) {
  const headers = [...TABS[tab]];
  let ws = wb.getWorksheet(tab);
  if (!ws) ws = wb.addWorksheet(tab);
  const head = ws.getRow(1);
  head.values = headers;
  head.font = { bold: true };
  head.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEEF0F5" } };
  ws.views = [{ state: "frozen", ySplit: 1 }];
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: headers.length } };
  headers.forEach((h, i) => {
    const col = ws!.getColumn(i + 1);
    col.width = Math.max(12, Math.min(40, h.length + 4));
    if (h.includes("(₹)")) col.numFmt = '"₹"#,##0.00';
  });
  return ws;
}

/** Remove the default empty "Sheet1" once our tabs exist. */
function dropBlankDefault(wb: ExcelJS.Workbook) {
  const s = wb.getWorksheet("Sheet1");
  if (s && s.actualRowCount === 0 && wb.worksheets.length > 1) wb.removeWorksheet(s.id);
}

export async function excelEnsureTabs() {
  const { file } = excelConfig();
  if (!file) throw new SheetsError("Excel export is not configured", false);
  return locked(async () => {
    try {
      const wb = await load(file);
      (Object.keys(TABS) as Tab[]).forEach((t) => sheet(wb, t));
      dropBlankDefault(wb);
      await save(wb, file);
    } catch (e) {
      throw wrap(e);
    }
  });
}

/** Update rows whose first column matches, append the rest. */
export async function excelUpsertRows(tab: Tab, rows: Cell[][]) {
  const { file } = excelConfig();
  if (!file) throw new SheetsError("Excel export is not configured", false);
  if (!rows.length) return;
  return locked(async () => {
    try {
      const wb = await load(file);
      const ws = sheet(wb, tab);
      const index = new Map<string, number>();
      ws.eachRow((r, n) => {
        if (n > 1) {
          const key = r.getCell(1).value;
          if (key != null && key !== "") index.set(String(key), n);
        }
      });
      for (const row of rows) {
        const at = index.get(String(row[0]));
        if (at) ws.getRow(at).values = row;
        else index.set(String(row[0]), ws.addRow(row).number);
      }
      dropBlankDefault(wb);
      await save(wb, file);
    } catch (e) {
      throw wrap(e);
    }
  });
}

/** Rebuild a tab from scratch (Resync everything). */
export async function excelReplaceTab(tab: Tab, rows: Cell[][]) {
  const { file } = excelConfig();
  if (!file) throw new SheetsError("Excel export is not configured", false);
  return locked(async () => {
    try {
      const wb = await load(file);
      // Recreate the tab so no stale rows survive; Resync runs tabs in TABS order,
      // so the workbook ends up in the standard tab order too.
      const old = wb.getWorksheet(tab);
      if (old) wb.removeWorksheet(old.id);
      const ws = sheet(wb, tab);
      ws.addRows(rows);
      dropBlankDefault(wb);
      await save(wb, file);
    } catch (e) {
      throw wrap(e);
    }
  });
}
