import Link from "next/link";
import type { Role } from "@prisma/client";
import { db } from "@/lib/prisma";
import { ownedEnquiry, requireRole } from "@/lib/rbac";
import { ist } from "@/lib/format";
import { Avatar, Card, EmptyState, StatusPill } from "@/components/ui";
import { Thread } from "@/features/booking/components/thread";

/** Enquiry threads for the signed-in client or creator, newest first. */
export async function Inbox({ role }: { role: "CLIENT" | "CREATOR" }) {
  const u = await requireRole(role);
  const rows = await db.enquiry.findMany({
    where: role === "CLIENT" ? { client: { userId: u.id } } : { creator: { userId: u.id } },
    include: {
      client: { include: { user: { select: { name: true, avatarUrl: true } } } },
      creator: { include: { user: { select: { name: true, avatarUrl: true } } } },
      messages: { orderBy: { createdAt: "desc" }, take: 1 },
    },
    orderBy: { updatedAt: "desc" },
  });
  const base = role === "CLIENT" ? "/client/messages/" : "/creator/messages/";
  return (
    <div className="stack">
      <header className="page-header">
        <div>
          <h1>Messages</h1>
          <p>
            {role === "CLIENT"
              ? "Questions you have asked creators before booking."
              : "Questions from clients before they book."}
          </p>
        </div>
      </header>
      {rows.length ? (
        <div className="stack">
          {rows.map((e) => {
            const other = role === "CLIENT" ? e.creator.user : e.client.user;
            const last = e.messages[0];
            return (
              <Link key={e.id} href={base + e.id} className="card inbox-row">
                <Avatar name={other.name} src={other.avatarUrl} size={44} />
                <span className="stack-sm">
                  <b>{other.name}</b>
                  <small className="muted">{last ? last.body.slice(0, 90) : "No messages yet"}</small>
                </span>
                <small className="muted">{ist(e.updatedAt, "d MMM")}</small>
              </Link>
            );
          })}
        </div>
      ) : (
        <EmptyState title="No messages yet">
          {role === "CLIENT" ? (
            <p>
              Ask a creator a question from their profile. <Link href="/find">Find talent</Link>
            </p>
          ) : (
            <p>Client questions appear here.</p>
          )}
        </EmptyState>
      )}
    </div>
  );
}

export async function EnquiryView({ id, role }: { id: string; role: Role }) {
  const { e } = await ownedEnquiry(id, [role]);
  const other = role === "CLIENT" ? e.creator.user : e.client.user;
  const base = role === "CLIENT" ? "/client/bookings/" : "/creator/bookings/";
  return (
    <div className="stack">
      <Link className="text-link" href={role === "CLIENT" ? "/client/messages" : "/creator/messages"}>
        ← All messages
      </Link>
      <div className="row">
        <Avatar name={other.name} src={other.avatarUrl} size={48} />
        <h1>{other.name}</h1>
      </div>
      {role === "CLIENT" && (
        <p>
          <Link href={"/creators/" + e.creator.handle}>View profile</Link> ·{" "}
          <Link href={"/book/" + e.creator.handle}>Request booking</Link>
        </p>
      )}
      {e.bookings.length > 0 && (
        <Card className="stack">
          <h2>Linked bookings</h2>
          {e.bookings.map((b) => (
            <Link key={b.id} href={base + b.code} className="between">
              <span>
                {b.code} · {b.serviceTitle} · {ist(b.startAt, "d MMM")}
              </span>
              <StatusPill status={b.status} />
            </Link>
          ))}
        </Card>
      )}
      <Card className="stack">
        <Thread url={"/api/enquiries/" + e.id + "/messages"} empty="Ask about dates, packages or anything else." />
      </Card>
    </div>
  );
}
