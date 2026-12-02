import { BOOKING_PREFIX } from "@/lib/config";
import Link from "next/link";
import { ownedBooking } from "@/lib/rbac";
import { db } from "@/lib/prisma";
import { settings } from "@/lib/settings";
import { ist, money } from "@/lib/format";
import { Card, Button, StatusPill, SummaryPanel } from "@/components/ui";
import { ActionForm } from "@/components/ui/action-form";
import { Thread } from "./thread";
import { changeBooking, quoteBooking, reviewBooking } from "@/features/booking/actions";
import { QuoteForm } from "./quote";
import { releaseHolds } from "@/features/booking/transition";
import { formatPhone } from "@/lib/validation/phone";
import { nextState, type Event } from "@/features/booking/state";
import type { Role } from "@prisma/client";
export function Receipt({
  b,
  estimate = false,
}: {
  estimate?: boolean;
  b: {
    code: string;
    subtotalInPaise: number;
    platformFeeInPaise: number;
    taxInPaise: number;
    totalInPaise: number;
  };
}) {
  return (
    <div className="stack">
      <h3>{estimate ? "Estimate" : "Receipt"}</h3>
      <p>
        {estimate
          ? "Not charged until you accept and pay"
          : `Invoice ${BOOKING_PREFIX}INV-${b.code.slice(3)}`}
      </p>
      {[
        ["Service subtotal", b.subtotalInPaise],
        ["Platform fee", b.platformFeeInPaise],
        ["GST on fee", b.taxInPaise],
        ["Total", b.totalInPaise],
      ].map(([label, v]) => (
        <div className="between" key={label}>
          <span>{label}</span>
          <strong>{money(Number(v))}</strong>
        </div>
      ))}
    </div>
  );
}
export async function BookingDetail({
  code,
  role,
}: {
  code: string;
  role: Role;
}) {
  let { b } = await ownedBooking(code, [role]);
  // Apply request, quotation and payment-hold expiry lazily on read.
  const due = [b.requestExpiresAt, b.quoteValidUntil, b.holdExpiresAt].some((d) => d && d <= new Date());
  if (due && ["REQUESTED", "QUOTED", "PENDING_PAYMENT"].includes(b.status)) {
    await releaseHolds(b.creatorId);
    ({ b } = await ownedBooking(code, [role]));
  }
  const [logs, config] = await Promise.all([
    db.auditLog.findMany({
      where: { entityType: "Booking", entityId: b.id },
      orderBy: { createdAt: "asc" },
    }),
    settings(),
  ]);
  const quoteItems = Array.isArray(b.quoteItems)
    ? (b.quoteItems as { label: string; amountInPaise: number }[])
    : [];
  const waiting =
    b.status === "REQUESTED" && b.requestExpiresAt
      ? role === "CREATOR"
        ? `Reply by ${ist(b.requestExpiresAt)} IST or the request expires and the slot is released.`
        : `Waiting for ${b.creator.user.name} to reply. The request expires on ${ist(b.requestExpiresAt)} IST.`
      : b.status === "QUOTED" && b.quoteValidUntil && role === "CLIENT"
        ? `Review the quotation by ${ist(b.quoteValidUntil)} IST. Nothing is charged until you accept and pay.`
        : null;
  const refundable =
    +b.startAt - Date.now() >= config.cancellationWindowHours * 3600000;
  const events: Partial<Record<Event, string>> = {
    acceptQuote: "Accept quotation and pay",
    declineQuote: "Decline quotation",
    decline: "Decline request",
    start: "Start session",
    deliver: "Mark delivered",
    accept: "Accept delivery",
    dispute: "Raise issue",
    cancel: "Cancel booking",
    refund: "Refund payment",
    resolve: "Resolve as completed",
  };
  return (
    <div className="stack">
      <div className="eyebrow">{code}</div>
      <div className="between">
        <h1>{b.serviceTitle}</h1>
        <StatusPill status={b.status} />
      </div>
      <div className="two">
        <div className="stack">
          <Card className="stack">
            <h2>Session details</h2>
            <p>
              {b.creator.user.name} with {b.client.user.name}
            </p>
            <strong>{ist(b.startAt)} IST</strong>
            <p>
              {b.isRemote ? "Remote session" : b.location}
              {b.contactPhone && <> · {formatPhone(b.contactPhone)}</>}
            </p>
            {b.eventType && <p>Event: {b.eventType}</p>}
            {b.notes && <p>{b.notes}</p>}
            {b.deliveryLink && (
              <a href={b.deliveryLink} target="_blank" rel="noreferrer">
                Open delivered work
              </a>
            )}
          </Card>
          {waiting && (
            <p className="notice" role="status">
              {waiting}
            </p>
          )}
          {quoteItems.length > 0 && (
            <Card className="stack">
              <h2>Quotation</h2>
              <div className="quote-lines">
                {quoteItems.map((q, i) => (
                  <div className="between" key={i}>
                    <span>{q.label}</span>
                    <strong>{money(q.amountInPaise)}</strong>
                  </div>
                ))}
              </div>
              {b.quoteMessage && <p>{b.quoteMessage}</p>}
              {b.quoteValidUntil && (
                <small className="muted">Valid until {ist(b.quoteValidUntil)} IST</small>
              )}
            </Card>
          )}
          {b.declineReason && (
            <Card className="stack">
              <h2>Declined</h2>
              <p>{b.declineReason}</p>
            </Card>
          )}
          {role === "CREATOR" && ["REQUESTED", "QUOTED"].includes(b.status) && (
            <Card className="stack">
              <h2>{b.status === "QUOTED" ? "Revise your quotation" : "Reply to this request"}</h2>
              {b.status === "REQUESTED" && (
                <ActionForm action={quoteBooking.bind(null, code)}>
                  <input type="hidden" name="mode" value="listed" />
                  <p>Accept at your listed price of {money(b.service.priceInPaise)}.</p>
                  <div>
                    <Button variant="primary">Accept at listed price</Button>
                  </div>
                </ActionForm>
              )}
              <details>
                <summary>Send a custom quotation</summary>
                <QuoteForm
                  code={code}
                  serviceTitle={b.serviceTitle}
                  listedInPaise={b.quoteAmountInPaise ?? b.service.priceInPaise}
                  today={ist(new Date(), "yyyy-MM-dd")}
                  maxDate={ist(b.startAt, "yyyy-MM-dd")}
                />
              </details>
            </Card>
          )}
          <Card className="stack">
            <h2>Booking timeline</h2>
            {logs.map((l) => (
              <div className="between" key={l.id}>
                <StatusPill status={l.action} />
                <small>{ist(l.createdAt)}</small>
              </div>
            ))}
          </Card>
          <Card className="stack">
            <h2>Messages</h2>
            <Thread code={code} />
          </Card>
          {role === "CLIENT" && b.status === "COMPLETED" && (
            <Card className="stack">
              <h2>Your review</h2>
              {b.review ? (
                <p>
                  {b.review.rating}/5 · {b.review.comment}
                </p>
              ) : (
                <ActionForm action={reviewBooking.bind(null, code)}>
                  <label>
                    Rating
                    <select name="rating" defaultValue="5">
                      {[5, 4, 3, 2, 1].map((n) => (
                        <option key={n}>{n}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Comment
                    <textarea name="comment" required />
                  </label>
                  <Button>Leave review</Button>
                </ActionForm>
              )}
            </Card>
          )}
        </div>
        <div className="stack">
          <SummaryPanel>
            <Receipt b={b} estimate={["REQUESTED", "QUOTED", "DECLINED", "EXPIRED"].includes(b.status)} />
            <Link
              className="btn ghost"
              href={"/" + role.toLowerCase() + "/bookings/" + code + "/receipt"}
            >
              Printable receipt
            </Link>
          </SummaryPanel>
          {role === "CLIENT" && b.status === "PENDING_PAYMENT" && (
            <Link className="btn primary" href={"/checkout/" + code}>
              Continue to checkout
            </Link>
          )}
          {(Object.entries(events) as [Event, string][])
            .filter(([event]) => nextState(b.status, event, role, refundable))
            .map(([event, label]) => (
              <Card key={event}>
                <ActionForm action={changeBooking.bind(null, code)}>
                  <input type="hidden" name="event" value={event} />
                  {event === "cancel" && (
                    <p>
                      {["REQUESTED", "QUOTED"].includes(b.status)
                        ? "Nothing has been charged. The time slot is released."
                        : b.status === "PENDING_PAYMENT"
                        ? "Your unpaid hold will be released."
                        : role === "CREATOR" ||
                            (role === "CLIENT" && refundable)
                          ? "This cancellation gives the client a full refund."
                          : "This cancellation does not include a refund."}
                    </p>
                  )}
                  {event === "deliver" && (
                    <label>
                      Delivery link (optional)
                      <input name="link" type="url" />
                    </label>
                  )}
                  {(role === "ADMIN" ||
                    event === "dispute" ||
                    event === "decline" ||
                    event === "declineQuote" ||
                    (role === "CREATOR" && event === "cancel")) && (
                    <label>
                      Reason
                      <textarea name="note" required />
                    </label>
                  )}
                  <Button
                    variant={
                      event === "acceptQuote" ? "primary" : ["cancel", "decline", "declineQuote"].includes(event) ? "ghost" : "dark"
                    }
                  >
                    {label}
                  </Button>
                </ActionForm>
              </Card>
            ))}
        </div>
      </div>
    </div>
  );
}
