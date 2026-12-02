"use client";
import { useState } from "react";
import { Button } from "@/components/ui";
import { ActionForm } from "@/components/ui/action-form";
import { quoteBooking } from "@/features/booking/actions";
import { money } from "@/lib/format";

type Row = { key: number; label: string; amount: string };

/** Creator form: line items, validity date and a message. */
export function QuoteForm({
  code,
  serviceTitle,
  listedInPaise,
  maxDate,
  today,
}: {
  code: string;
  serviceTitle: string;
  listedInPaise: number;
  /** Last day the quote may be valid (the event day). */
  maxDate: string;
  today: string;
}) {
  const [rows, setRows] = useState<Row[]>([
    { key: 0, label: serviceTitle, amount: String(listedInPaise / 100) },
  ]);
  const total = rows.reduce((a, r) => a + (Number(r.amount) || 0), 0);
  const update = (key: number, patch: Partial<Row>) =>
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  return (
    <ActionForm action={quoteBooking.bind(null, code)} className="stack">
      <input type="hidden" name="mode" value="custom" />
      <fieldset className="stack quote-items">
        <legend>Line items</legend>
        {rows.map((r, i) => (
          <div className="quote-row" key={r.key}>
            <label>
              <span className="sr-only">Item {i + 1}</span>
              <input
                name="label"
                required
                maxLength={120}
                placeholder="e.g. Extra hour of coverage"
                value={r.label}
                onChange={(e) => update(r.key, { label: e.target.value })}
              />
            </label>
            <label>
              <span className="sr-only">Amount for item {i + 1} in rupees</span>
              <input
                name="amount"
                type="number"
                inputMode="decimal"
                min={1}
                step="1"
                required
                placeholder="₹"
                value={r.amount}
                onChange={(e) => update(r.key, { amount: e.target.value })}
              />
            </label>
            {rows.length > 1 && (
              <button
                type="button"
                className="text-link"
                onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}
              >
                Remove
              </button>
            )}
          </div>
        ))}
        {rows.length < 20 && (
          <div>
            <button
              type="button"
              className="text-link"
              onClick={() =>
                setRows((rs) => [...rs, { key: Math.max(...rs.map((x) => x.key)) + 1, label: "", amount: "" }])
              }
            >
              Add line item
            </button>
          </div>
        )}
      </fieldset>
      <div className="between">
        <span>Quotation total</span>
        <strong>{money(Math.round(total * 100))}</strong>
      </div>
      <label>
        Valid until
        <input type="date" name="validUntil" required min={today} max={maxDate} defaultValue={maxDate < today ? today : undefined} />
      </label>
      <label>
        Message to the client
        <textarea name="message" maxLength={2000} placeholder="What the price includes, travel, deliverables" />
      </label>
      <small className="muted">The client sees the total plus the platform fee and GST before paying.</small>
      <div>
        <Button variant="primary">Send quotation</Button>
      </div>
    </ActionForm>
  );
}
