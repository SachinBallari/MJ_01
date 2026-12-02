"use client";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui";
import { ist } from "@/lib/format";
type Msg = {
  id: string;
  body: string;
  createdAt: string;
  sender: { name: string };
};
export function Thread({
  code,
  url: endpoint,
  empty = "Start a conversation about this session.",
}: {
  code?: string;
  /** Messages endpoint; defaults to the booking thread for `code`. */
  url?: string;
  empty?: string;
}) {
  const [rows, set] = useState<Msg[]>([]),
    [message, edit] = useState(""),
    [error, err] = useState("");
  const url = endpoint ?? "/api/bookings/" + code + "/messages";
  const refresh = useCallback(async () => {
    try {
      const r = await fetch(url);
      if (r.ok) set(await r.json());
    } catch {
      err("Unable to load messages");
    }
  }, [url]);
  useEffect(() => {
    refresh();
    const id = setInterval(refresh, 10000);
    return () => clearInterval(id);
  }, [refresh]);
  return (
    <div className="stack">
      {rows.length ? (
        rows.map((r) => (
          <div className="message" key={r.id}>
            <strong>{r.sender.name}</strong>
            <small> · {ist(r.createdAt)}</small>
            <p>{r.body}</p>
          </div>
        ))
      ) : (
        <p>{empty}</p>
      )}
      <form
        className="form"
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            const r = await fetch(url, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ body: message }),
            });
            if (!r.ok) throw Error();
            edit("");
            err("");
            await refresh();
          } catch {
            err("Message could not be sent");
          }
        }}
      >
        <label>
          Message
          <textarea
            value={message}
            onChange={(e) => edit(e.target.value)}
            maxLength={3000}
            required
          />
        </label>
        <Button>Send message</Button>
      </form>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
