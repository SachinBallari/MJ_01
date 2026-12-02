"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Bell } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui";
type Item = {
  id: string;
  title: string;
  href: string | null;
  readAt: string | Date | null;
};
export function BellMenu({
  initial,
  unread,
}: {
  initial: Item[];
  unread: number;
}) {
  const [items, set] = useState(initial),
    [count, c] = useState(unread);
  useEffect(() => {
    async function refresh() {
      try {
        const r = await fetch("/api/notifications");
        if (r.ok) {
          const v = await r.json();
          set(v.rows);
          c(v.count);
        }
      } catch {}
    }
    const int = setInterval(refresh, 30000);
    return () => clearInterval(int);
  }, []);
  return (
    <Dialog
      title="Notifications"
      trigger={
        <button
          className="icon"
          style={{ position: "relative" }}
          aria-label={"Notifications, " + count + " unread"}
        >
          <Bell />
          {count > 0 && <sup className="notif-count">{count}</sup>}
        </button>
      }
    >
      <div className="stack">
        {items.length ? (
          items.map((n) => (
            <Link key={n.id} href={n.href ?? "#"}>
              {n.title}
            </Link>
          ))
        ) : (
          <p>You’re all caught up.</p>
        )}
        <Button
          variant="ghost"
          onClick={async () => {
            const r = await fetch("/api/notifications", { method: "POST" });
            if (r.ok) c(0);
          }}
        >
          Mark all read
        </Button>
      </div>
    </Dialog>
  );
}
