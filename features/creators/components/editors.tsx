"use client";
import { prepareImage } from "@/lib/prepare-image";
import { useEffect, useState } from "react";
import { Button, Toggle } from "@/components/ui";
import { ArrowDown, ArrowUp, GripVertical, Trash2 } from "lucide-react";
export function MediaField({
  name = "avatarUrl",
  label = "Avatar URL",
  initial = "",
  upload,
  onChange,
}: {
  name?: string;
  label?: string;
  initial?: string;
  upload: boolean;
  onChange?: (s: string) => void;
}) {
  const [value, set] = useState(initial),
    [error, err] = useState("");
  function change(s: string) {
    set(s);
    onChange?.(s);
  }
  return (
    <div className="stack">
      <label>
        {label}
        <input
          type="url"
          name={name}
          value={value}
          placeholder="https://"
          onChange={(e) => change(e.target.value)}
        />
      </label>
      {upload && (
        <label>
          Upload image
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              try {
                const f = new FormData();
                f.set("file", await prepareImage(file));
                const res = await fetch("/api/upload", {
                  method: "POST",
                  body: f,
                });
                const d = await res.json();
                if (!res.ok) throw Error(d.error);
                change(d.url);
                err("");
              } catch (ex) {
                err(ex instanceof Error ? ex.message : "Upload failed");
              }
            }}
          />
        </label>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
export function HandleInput({ initial }: { initial: string }) {
  const [v, set] = useState(initial),
    [msg, setMsg] = useState("");
  useEffect(() => {
    if (v.length < 3) return;
    const ac = new AbortController();
    const id = setTimeout(async () => {
      try {
        const r = await fetch("/api/handle?handle=" + encodeURIComponent(v), {
          signal: ac.signal,
        });
        if (r.ok)
          setMsg((await r.json()).available ? "Available" : "Already taken");
      } catch {}
    }, 300);
    return () => {
      clearTimeout(id);
      ac.abort();
    };
  }, [v]);
  return (
    <label>
      Public handle
      <input
        name="handle"
        required
        minLength={3}
        value={v}
        onChange={(e) => {
          set(e.target.value);
          setMsg("");
        }}
      />
      <small aria-live="polite">{msg}</small>
    </label>
  );
}
type Item = { title: string; mediaUrl: string };
export function PortfolioEditor({
  initial,
  upload,
}: {
  initial: Item[];
  upload: boolean;
}) {
  const [items, set] = useState(
      initial.map((p, i) => ({ ...p, key: String(i) })),
    ),
    [drag, dragTo] = useState(-1);
  function move(i: number, j: number) {
    if (j < 0 || j >= items.length) return;
    const copy = [...items];
    copy.splice(j, 0, copy.splice(i, 1)[0]);
    set(copy);
  }
  return (
    <div className="stack">
      <input type="hidden" name="portfolio" value={JSON.stringify(items)} />
      {items.map((p, i) => (
        <div
          key={p.key}
          className="card stack"
          onDragOver={(e) => e.preventDefault()}
          onDrop={() => move(drag, i)}
        >
          <div className="between">
            <span draggable onDragStart={() => dragTo(i)} className="row">
              <GripVertical size={18} />
              Work {i + 1}
            </span>
            <div className="row">
              <button
                type="button"
                aria-label="Move earlier"
                onClick={() => move(i, i - 1)}
              >
                <ArrowUp size={16} />
              </button>
              <button
                type="button"
                aria-label="Move later"
                onClick={() => move(i, i + 1)}
              >
                <ArrowDown size={16} />
              </button>
              <button
                type="button"
                aria-label="Remove image"
                onClick={() => set(items.filter((_, j) => j !== i))}
              >
                <Trash2 size={16} />
              </button>
            </div>
          </div>
          <label>
            Project title
            <input
              required
              value={p.title}
              onChange={(e) =>
                set(
                  items.map((v, j) =>
                    i === j ? { ...v, title: e.target.value } : v,
                  ),
                )
              }
            />
          </label>
          <MediaField
            name={"image" + i}
            label="Image URL"
            initial={p.mediaUrl}
            upload={upload}
            onChange={(s) =>
              set(items.map((v, j) => (i === j ? { ...v, mediaUrl: s } : v)))
            }
          />
        </div>
      ))}
      <Button
        type="button"
        variant="ghost"
        onClick={() =>
          set([...items, { key: crypto.randomUUID(), mediaUrl: "", title: "" }])
        }
      >
        Add image
      </Button>
    </div>
  );
}
export type ServiceDraft = {
  title: string;
  description: string;
  category: string;
  price: number;
  durationMinutes: number;
  deliveryDays: number;
  inclusions: string;
};
export function ServicesEditor({
  initial,
  categories,
}: {
  initial: ServiceDraft[];
  categories: string[];
}) {
  const [items, set] = useState(initial);
  return (
    <div className="stack">
      <input type="hidden" name="services" value={JSON.stringify(items)} />
      {items.map((s, i) => (
        <div className="card stack" key={i}>
          {(Object.keys(s) as (keyof ServiceDraft)[]).map((k) => (
            <label key={k}>
              {
                {
                  title: "Service title",
                  description: "Description",
                  category: "Category",
                  price: "Price (₹)",
                  durationMinutes: "Duration in minutes",
                  deliveryDays: "Delivery days",
                  inclusions: "Inclusions (comma-separated)",
                }[k]
              }
              <input
                required={k !== "description"}
                type={typeof s[k] === "number" ? "number" : "text"}
                value={s[k]}
                onChange={(e) =>
                  set(
                    items.map((x, j) =>
                      j === i
                        ? {
                            ...x,
                            [k]:
                              typeof x[k] === "number"
                                ? Number(e.target.value)
                                : e.target.value,
                          }
                        : x,
                    ),
                  )
                }
              />
            </label>
          ))}
          <Button
            type="button"
            variant="ghost"
            onClick={() => set(items.filter((_, j) => j !== i))}
          >
            Remove service
          </Button>
        </div>
      ))}
      <Button
        type="button"
        variant="ghost"
        onClick={() =>
          set([
            ...items,
            {
              title: "",
              description: "",
              category: categories[0] ?? "Photographer",
              price: 1500,
              durationMinutes: 60,
              deliveryDays: 3,
              inclusions: "Edited files",
            },
          ])
        }
      >
        Add service
      </Button>
    </div>
  );
}
type Rule = { weekday: number; startMinute: number; endMinute: number };
function time(n: number) {
  return [Math.floor(n / 60), n % 60]
    .map((x) => String(x).padStart(2, "0"))
    .join(":");
}
function mins(s: string) {
  const [h, m] = s.split(":").map(Number);
  return h * 60 + m;
}
export function WeekEditor({ initial }: { initial: Rule[] }) {
  const [rules, set] = useState(initial);
  return (
    <div className="stack">
      <input type="hidden" name="rules" value={JSON.stringify(rules)} />
      {[
        "Sunday",
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
      ].map((day, i) => {
        const r = rules.find((v) => v.weekday === i);
        return (
          <div className="row" key={day}>
            <label className="row">
              <Toggle
                checked={!!r}
                onChange={() =>
                  set(
                    r
                      ? rules.filter((v) => v.weekday !== i)
                      : [
                          ...rules,
                          { weekday: i, startMinute: 540, endMinute: 1020 },
                        ],
                  )
                }
              />
              {day}
            </label>
            {r &&
              (["startMinute", "endMinute"] as const).map((k) => (
                <label key={k}>
                  {k === "startMinute" ? "From" : "Until"}
                  <input
                    aria-label={day + " " + k}
                    type="time"
                    value={time(r[k])}
                    onChange={(e) =>
                      set(
                        rules.map((v) =>
                          v.weekday === i
                            ? { ...v, [k]: mins(e.target.value) }
                            : v,
                        ),
                      )
                    }
                  />
                </label>
              ))}
          </div>
        );
      })}
    </div>
  );
}
