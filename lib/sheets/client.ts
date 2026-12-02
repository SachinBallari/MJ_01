import "server-only";
import { sheets as sheetsApi, auth as gauth, type sheets_v4 } from "@googleapis/sheets";
import { env } from "@/lib/env";
import { TABS, type Cell, type Tab, safe } from "./rows";

export function sheetsConfig() {
  const id = env.GOOGLE_SHEETS_ID,
    email = env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
    key = env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, "\n");
  const missing = [
    !id && "GOOGLE_SHEETS_ID",
    !email && "GOOGLE_SERVICE_ACCOUNT_EMAIL",
    !key && "GOOGLE_PRIVATE_KEY",
  ].filter(Boolean) as string[];
  return { configured: missing.length === 0, missing, id, email, key };
}

import { SheetsError } from "./errors";
export { SheetsError };

function wrap(e: unknown): SheetsError {
  const status = Number((e as { code?: number; status?: number })?.code ?? (e as { status?: number })?.status);
  const msg = e instanceof Error ? e.message : String(e);
  return new SheetsError(status ? `${status}: ${msg}` : msg, !status || status === 429 || status >= 500);
}

let cached: sheets_v4.Sheets | null = null;
function api() {
  const c = sheetsConfig();
  if (!c.configured) throw new SheetsError("Google Sheets is not configured", false);
  if (!cached) {
    const jwt = new gauth.JWT({
      email: c.email,
      key: c.key,
      scopes: ["https://www.googleapis.com/auth/spreadsheets"],
    });
    cached = sheetsApi({ version: "v4", auth: jwt });
  }
  return { s: cached, id: c.id! };
}

const quote = (tab: Tab) => `'${tab.replace(/'/g, "''")}'`;

/** Creates missing tabs and writes a frozen, bold header row. */
export async function ensureTabs() {
  const { s, id } = api();
  try {
    const meta = await s.spreadsheets.get({ spreadsheetId: id, fields: "sheets.properties" });
    const existing = new Map(
      (meta.data.sheets ?? []).map((x) => [x.properties?.title ?? "", x.properties?.sheetId ?? 0]),
    );
    const add = (Object.keys(TABS) as Tab[]).filter((t) => !existing.has(t));
    if (add.length) {
      const r = await s.spreadsheets.batchUpdate({
        spreadsheetId: id,
        requestBody: { requests: add.map((title) => ({ addSheet: { properties: { title } } })) },
      });
      r.data.replies?.forEach((rep, i) => existing.set(add[i], rep.addSheet?.properties?.sheetId ?? 0));
    }
    await s.spreadsheets.values.batchUpdate({
      spreadsheetId: id,
      requestBody: {
        valueInputOption: "RAW",
        data: (Object.keys(TABS) as Tab[]).map((t) => ({
          range: `${quote(t)}!A1`,
          values: [[...TABS[t]]],
        })),
      },
    });
    await s.spreadsheets.batchUpdate({
      spreadsheetId: id,
      requestBody: {
        requests: (Object.keys(TABS) as Tab[]).flatMap((t) => {
          const sheetId = existing.get(t)!;
          return [
            {
              updateSheetProperties: {
                properties: { sheetId, gridProperties: { frozenRowCount: 1 } },
                fields: "gridProperties.frozenRowCount",
              },
            },
            {
              repeatCell: {
                range: { sheetId, startRowIndex: 0, endRowIndex: 1 },
                cell: {
                  userEnteredFormat: {
                    textFormat: { bold: true },
                    backgroundColor: { red: 0.93, green: 0.94, blue: 0.96 },
                  },
                },
                fields: "userEnteredFormat(textFormat.bold,backgroundColor)",
              },
            },
            // Filter dropdowns on every column so rows can be sorted and filtered.
            { setBasicFilter: { filter: { range: { sheetId, startRowIndex: 0, startColumnIndex: 0, endColumnIndex: TABS[t].length } } } },
            // Rupee columns as ₹ with two decimals.
            ...TABS[t]
              .map((h, i) => [h, i] as const)
              .filter(([h]) => h.includes("(₹)"))
              .map(([, i]) => ({
                repeatCell: {
                  range: { sheetId, startRowIndex: 1, startColumnIndex: i, endColumnIndex: i + 1 },
                  cell: { userEnteredFormat: { numberFormat: { type: "CURRENCY", pattern: "₹#,##0.00" } } },
                  fields: "userEnteredFormat.numberFormat",
                },
              })),
            {
              autoResizeDimensions: {
                dimensions: { sheetId, dimension: "COLUMNS", startIndex: 0, endIndex: TABS[t].length },
              },
            },
          ];
        }),
      },
    });
    return existing;
  } catch (e) {
    throw wrap(e);
  }
}

/** Updates rows whose first column matches, appends the rest. One read + two writes per tab. */
export async function upsertRows(tab: Tab, rows: Cell[][]) {
  if (!rows.length) return;
  const { s, id } = api();
  try {
    const col = await s.spreadsheets.values.get({ spreadsheetId: id, range: `${quote(tab)}!A:A` });
    const index = new Map<string, number>();
    (col.data.values ?? []).forEach((r, i) => i > 0 && r[0] && index.set(String(r[0]), i + 1));
    const updates: sheets_v4.Schema$ValueRange[] = [],
      appends: Cell[][] = [];
    for (const row of rows) {
      const clean = row.map(safe);
      const at = index.get(String(row[0]));
      if (at) updates.push({ range: `${quote(tab)}!A${at}`, values: [clean] });
      else appends.push(clean);
    }
    if (updates.length)
      await s.spreadsheets.values.batchUpdate({
        spreadsheetId: id,
        requestBody: { valueInputOption: "RAW", data: updates },
      });
    if (appends.length)
      await s.spreadsheets.values.append({
        spreadsheetId: id,
        range: `${quote(tab)}!A1`,
        valueInputOption: "RAW",
        insertDataOption: "INSERT_ROWS",
        requestBody: { values: appends },
      });
  } catch (e) {
    throw wrap(e);
  }
}

/** Clears a tab below the header and writes all rows (Resync everything). */
export async function replaceTab(tab: Tab, rows: Cell[][]) {
  const { s, id } = api();
  try {
    await s.spreadsheets.values.clear({ spreadsheetId: id, range: `${quote(tab)}!A2:Z` });
    for (let i = 0; i < rows.length; i += 2000)
      await s.spreadsheets.values.update({
        spreadsheetId: id,
        range: `${quote(tab)}!A${i + 2}`,
        valueInputOption: "RAW",
        requestBody: { values: rows.slice(i, i + 2000).map((r) => r.map(safe)) },
      });
  } catch (e) {
    throw wrap(e);
  }
}
