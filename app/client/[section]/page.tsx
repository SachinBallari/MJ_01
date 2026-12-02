import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Workspace } from "@/components/shell/workspace";
import { AccountSettings } from "@/components/shell/settings";
import { Card, EmptyState } from "@/components/ui";
import { CreatorCard } from "@/features/creators/components/creator-card";
import { requireRole } from "@/lib/rbac";
import { db } from "@/lib/prisma";
import { cardInclude, publicCreator } from "@/lib/discovery";
import { ist } from "@/lib/format";
export async function generateMetadata({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  return {
    title:
      section.slice(0, 1).toUpperCase() + section.slice(1).replaceAll("-", " "),
    robots: { index: false, follow: false },
  };
}
export default async function Page({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params,
    u = await requireRole("CLIENT");
  let content;
  if (section === "saved") redirect("/client/shortlist");
  if (section === "settings") content = <AccountSettings />;
  else if (section === "shortlist") {
    const saved = await db.savedCreator.findMany({
      where: { client: { userId: u.id }, creator: publicCreator },
      include: { creator: { include: cardInclude } },
      orderBy: { createdAt: "desc" },
    });
    const groups = new Map<string, { label: string; query: string; rows: typeof saved }>();
    for (const s of saved) {
      const key = s.searchQuery ?? "";
      const g = groups.get(key) ?? { label: s.searchLabel ?? "Saved from profiles", query: key, rows: [] };
      g.rows.push(s);
      groups.set(key, g);
    }
    content = (
      <>
        <header className="page-header">
          <div>
            <h1>Shortlist</h1>
            <p>Creators you saved, grouped by the search you found them in.</p>
          </div>
        </header>
        {[...groups.values()].map((g) => (
          <form action="/compare" method="get" className="stack" key={g.query || "none"}>
            <div className="between">
              <h2 className="section-title">{g.label}</h2>
              {g.query && (
                <Link className="text-link" href={"/find/results?" + g.query}>
                  Run this search again
                </Link>
              )}
            </div>
            {g.query && <input type="hidden" name="q" value={g.query} />}
            {(() => {
              const p = new URLSearchParams(g.query);
              return ["category", "date", "city"].map((k) =>
                p.get(k) ? <input key={k} type="hidden" name={k} value={p.get(k)!} /> : null,
              );
            })()}
            <div className="grid">
              {g.rows.map((s) => (
                <div className="stack-sm" key={s.creatorId}>
                  <CreatorCard c={s.creator} />
                  <label className="row compare-check">
                    <input type="checkbox" name="ids" value={s.creatorId} /> Compare
                  </label>
                </div>
              ))}
            </div>
            {g.rows.length > 1 && (
              <div>
                <button className="btn ghost sm">Compare selected</button>
              </div>
            )}
          </form>
        ))}
        {!saved.length && (
          <EmptyState title="Your shortlist is empty">
            <p>
              Tap the heart on a search result to keep it here. <Link href="/find">Find talent</Link>
            </p>
          </EmptyState>
        )}
      </>
    );
  } else if (section === "notifications") {
    const rows = await db.notification.findMany({
      where: { userId: u.id },
      orderBy: { createdAt: "desc" },
    });
    content = (
      <>
        <h1>Notifications</h1>
        {rows.map((n) => (
          <Card key={n.id}>
            <Link href={n.href ?? "/client"}>
              <h3>{n.title}</h3>
              <p>
                {n.body} · {ist(n.createdAt)}
              </p>
            </Link>
          </Card>
        ))}
        {!rows.length && (
          <EmptyState title="You’re all caught up">
            <Link href="/client">View bookings</Link>
          </EmptyState>
        )}
      </>
    );
  } else notFound();
  return (
    <Workspace role="CLIENT" section={section}>
      <div className="stack">{content}</div>
    </Workspace>
  );
}
