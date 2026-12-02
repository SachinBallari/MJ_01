import Link from "next/link";
import { Workspace } from "@/components/shell/workspace";
import { requireRole } from "@/lib/rbac";
import { db } from "@/lib/prisma";
import { ist } from "@/lib/format";
import { ActionForm } from "@/components/ui/action-form";
import { Button, Card, StatTile, StatusPill } from "@/components/ui";
import { syncTarget } from "@/lib/sheets/sink";
import { TABS } from "@/lib/sheets/rows";
import { resyncAll, syncNow } from "@/features/sheets/actions";

export const metadata = { title: "Data sync", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function Page() {
  await requireRole("ADMIN");
  const cfg = syncTarget();
  const [counts, failed, last] = await Promise.all([
    db.sheetSyncJob.groupBy({ by: ["status"], _count: true }),
    db.sheetSyncJob.findMany({ where: { status: "FAILED" }, orderBy: { updatedAt: "desc" }, take: 20 }),
    db.platformSetting.findUnique({ where: { key: "sheetsLastRun" } }),
  ]);
  const n = (s: string) => counts.find((c) => c.status === s)?._count ?? 0;
  const run = last?.value as { at?: string; done?: number; failed?: number; full?: boolean } | undefined;
  const sheetUrl = cfg.kind === "google" && cfg.location ? cfg.location : null;
  return (
    <Workspace role="ADMIN" section="data-sync">
      <div className="stack">
        <header className="page-header">
          <div>
            <h1>Data sync</h1>
            <p>
              A one-way copy of users, creators, bookings, payments and login activity in{" "}
              {cfg.kind === "excel" ? "an Excel workbook" : "Google Sheets"}. The app never reads it
              back. Passwords, reset tokens, ID documents and full IP addresses are never written.
            </p>
          </div>
        </header>
        <div className="kpi-row">
          <StatTile value={cfg.configured ? "Connected" : "Not configured"} label={cfg.label} />
          <StatTile value={n("PENDING")} label="Waiting" />
          <StatTile value={n("FAILED")} label="Failed" />
          <StatTile value={run?.at ? ist(run.at, "d MMM, h:mm a") : "Never"} label="Last run" />
        </div>
        {cfg.configured && cfg.kind === "excel" && (
          <p className="notice">
            Writing to <code>{cfg.location}</code>. Close the file in Excel before syncing; Excel
            locks open files.
          </p>
        )}
        {!cfg.configured && cfg.kind === "excel" ? (
          <Card className="stack">
            <h2 className="section-title">Choose an Excel file</h2>
            <p>
              Set <code>EXCEL_FILE_PATH</code> in <code>.env.local</code> to the workbook path, for
              example <code>C:/Users/you/Downloads/TAGX_Excel.xlsx</code>, then restart the app.
            </p>
          </Card>
        ) : !cfg.configured ? (
          <Card className="stack">
            <h2 className="section-title">Connect Google Sheets</h2>
            <p>
              Missing in <code>.env.local</code>: {cfg.missing.join(", ")}. Changes are queued until
              then, so nothing is lost.
            </p>
            <ol className="stack-sm">
              <li>In Google Cloud Console, create a project and enable the Google Sheets API.</li>
              <li>Create a service account, then add a JSON key and download it.</li>
              <li>
                Share the spreadsheet with the service account&apos;s email as <b>Editor</b>.
              </li>
              <li>
                Set <code>GOOGLE_SERVICE_ACCOUNT_EMAIL</code> to <code>client_email</code> and{" "}
                <code>GOOGLE_PRIVATE_KEY</code> to <code>private_key</code> from the JSON file (keep
                the <code>\n</code> sequences, in double quotes).
              </li>
              <li>Restart the app and press Resync everything.</li>
            </ol>
          </Card>
        ) : (
          <Card className="stack">
            <h2 className="section-title">Run sync</h2>
            <p>
              Changes sync when an admin opens a page, from the daily cron, or when you press Sync
              now. Resync everything rebuilds every tab from the database.
            </p>
            <div className="row">
              <ActionForm action={syncNow}>
                <Button variant="primary">Sync now</Button>
              </ActionForm>
              <ActionForm action={resyncAll}>
                <Button variant="ghost">Resync everything</Button>
              </ActionForm>
              {sheetUrl && (
                <Link className="text-link" href={sheetUrl} target="_blank" rel="noreferrer">
                  Open the sheet
                </Link>
              )}
            </div>
          </Card>
        )}
        <Card className="stack">
          <h2 className="section-title">Tabs</h2>
          <ul className="stack-sm">
            {Object.entries(TABS).map(([t, cols]) => (
              <li key={t}>
                <b>{t}</b>: <span className="muted">{cols.join(", ")}</span>
              </li>
            ))}
          </ul>
        </Card>
        {failed.length > 0 && (
          <Card className="stack">
            <h2 className="section-title">Failed after 5 tries</h2>
            {failed.map((f) => (
              <div className="between" key={f.id}>
                <span>
                  {f.entity} · <code>{f.entityId}</code>
                  <br />
                  <small className="muted">{f.lastError}</small>
                </span>
                <StatusPill status="FAILED" />
              </div>
            ))}
          </Card>
        )}
      </div>
    </Workspace>
  );
}
