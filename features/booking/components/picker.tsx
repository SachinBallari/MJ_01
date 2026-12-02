"use client";
import { useState } from "react";
import Link from "next/link";
import {
  Avatar,
  Button,
  Card,
  DateChip,
  TimeChip,
  SummaryPanel,
} from "@/components/ui";
import { Sheet } from "@/components/ui/dialog";
import { ActionForm } from "@/components/ui/action-form";
import { requestBooking } from "@/features/booking/reserve";
import { money, ist } from "@/lib/format";
import type { pricing } from "@/features/booking/pricing";
type Offer = {
  id: string;
  title: string;
  durationMinutes: number;
  deliveryDays: number;
  amounts: ReturnType<typeof pricing>;
};
export function Picker({
  handle,
  name,
  avatar,
  services,
  initial,
  days,
  slots,
  phone,
  prefill = {},
}: {
  handle: string;
  name: string;
  avatar: string | null;
  services: Offer[];
  initial: string;
  days: string[];
  slots: Record<string, Record<string, string[]>>;
  /** Formatted verified number, or "" when the account has none. */
  phone: string;
  prefill?: { day?: string; start?: string; eventType?: string; notes?: string; matchEventId?: string };
}) {
  const [id, setId] = useState(initial),
    svc = services.find((s) => s.id === id) ?? services[0];
  const first = (sid: string) =>
    days.find((d) => slots[sid][d].length) ?? days[0];
  const startDay = prefill.day && days.includes(prefill.day) ? prefill.day : first(svc.id);
  const preset = (slots[svc.id][startDay] ?? []).find((t) => prefill.start && ist(t, "HH:mm") === prefill.start) ?? "";
  const [day, setDay] = useState(startDay),
    [time, setTime] = useState(preset),
    [mode, setMode] = useState("Remote");
  const sum = (
    <div className="stack">
      <h2>Request summary</h2>
      <div className="row">
        <Avatar src={avatar} name={name} />
        <strong>{name}</strong>
      </div>
      <h3>{svc.title}</h3>
      <p>{time ? ist(time) + " IST" : "Select a date and time"}</p>
      {[
        ["Subtotal", svc.amounts.subtotalInPaise],
        ["Platform fee", svc.amounts.platformFeeInPaise],
        ["GST on fee", svc.amounts.taxInPaise],
      ].map(([k, v]) => (
        <div className="between" key={k}>
          <span>{k}</span>
          <strong>{money(Number(v))}</strong>
        </div>
      ))}
      <hr className="divider" />
      <div className="between">
        <h3>Estimated total</h3>
        <h3>{money(svc.amounts.totalInPaise)}</h3>
      </div>
      <small className="muted">
        Nothing is charged now. The creator has 48 hours to accept at this price, send a
        quotation or decline. You pay only after you accept.
      </small>
    </div>
  );
  return (
    <ActionForm action={requestBooking.bind(null, handle)} className="booking-form">
      <div className="two">
        <div className="stack">
          <Card className="stack">
            <h2>Select a service</h2>
            {services.map((s) => (
              <label key={s.id} className="service-option">
                <input
                  name="service"
                  type="radio"
                  value={s.id}
                  checked={id === s.id}
                  onChange={() => {
                    setId(s.id);
                    setDay(first(s.id));
                    setTime("");
                  }}
                />
                <span>
                  <b>{s.title}</b>
                  <small>
                    {s.durationMinutes} min · {s.deliveryDays}-day delivery
                  </small>
                </span>
                <strong>{money(s.amounts.subtotalInPaise)}</strong>
              </label>
            ))}
          </Card>
          <Card className="stack">
            <h2>Select date</h2>
            <div className="date-row">
              {days.map((d) => (
                <DateChip
                  key={d}
                  day={ist(d + "T12:00:00Z", "EEE")}
                  date={d.slice(8)}
                  disabled={!slots[id][d].length}
                  selected={d === day}
                  onClick={() => {
                    setDay(d);
                    setTime("");
                  }}
                />
              ))}
            </div>
            <h3>Select time</h3>
            <p>India Standard Time</p>
            <div className="row">
              {slots[id][day].map((t) => (
                <TimeChip
                  key={t}
                  selected={time === t}
                  onClick={() => setTime(t)}
                >
                  {ist(t, "h:mm a")}
                </TimeChip>
              ))}
              {!slots[id][day].length && (
                <p>No slots available on this date.</p>
              )}
            </div>
            <input type="hidden" name="start" value={time} />
          </Card>
          <Card className="stack">
            <h2>Session details</h2>
            <div className="row">
              {["Remote", "On-site"].map((m) => (
                <label key={m} className="chip">
                  <input
                    type="radio"
                    name="mode"
                    value={m}
                    checked={mode === m}
                    onChange={() => setMode(m)}
                  />
                  {m}
                </label>
              ))}
            </div>
            {mode === "On-site" && (
              <label>
                Address
                <input name="location" required />
              </label>
            )}
            <div className="locked-field">
              <span>Contact number</span>
              {phone ? (
                <>
                  <output aria-describedby="phone-note">
                    <LockIcon /> {phone}
                  </output>
                  <small id="phone-note" className="muted">
                    This is your verified account number.{" "}
                    <Link href="/client/settings#phone">Change it in Settings</Link>
                  </small>
                </>
              ) : (
                <p className="notice" role="alert">
                  Add a valid mobile number before requesting.{" "}
                  <Link href="/client/settings#phone">Add mobile number</Link>
                </p>
              )}
            </div>
            {prefill.eventType && <input type="hidden" name="eventType" value={prefill.eventType} />}
            {prefill.matchEventId && (
              <input type="hidden" name="matchEventId" value={prefill.matchEventId} />
            )}
            <label>
              Notes for the creator
              <textarea name="notes" maxLength={2000} defaultValue={prefill.notes ?? ""} />
            </label>
          </Card>
        </div>
        <aside className="booking-aside stack">
          <SummaryPanel>
            {sum}
            <Button disabled={!time || !phone} variant="primary">
              Request booking
            </Button>
          </SummaryPanel>
          <Card>
            <h3>Booking help</h3>
            <p>
              Review the <Link href="/terms">cancellation policy</Link> before
              requesting a session.
            </p>
          </Card>
        </aside>
      </div>
      <div className="paybar">
        <Sheet
          title="Booking details"
          trigger={<button type="button">View summary</button>}
        >
          {sum}
        </Sheet>
        <Button variant="primary" disabled={!time || !phone}>
          Request booking
        </Button>
      </div>
    </ActionForm>
  );
}

function LockIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="4" y="11" width="16" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}
