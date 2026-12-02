"use client";
import { APP_NAME } from "@/lib/config";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui";
import { Sheet } from "@/components/ui/dialog";
import { money } from "@/lib/format";
type GatewayWindow = Window & {
  Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
};
export function Checkout({
  code,
  amount,
  expiry,
  mock,
}: {
  code: string;
  amount: number;
  expiry: string;
  mock: boolean;
}) {
  const router = useRouter(),
    [left, setLeft] = useState<number | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  useEffect(() => {
    function tick() {
      setLeft(
        Math.max(0, Math.floor((Date.parse(expiry) - Date.now()) / 1000)),
      );
    }
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [expiry]);
  async function post(path: string, payload: object) {
    const r = await fetch("/api/payments/" + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, ...payload }),
    });
    if (!r.ok)
      throw Error(
        (await r.json().catch(() => ({}))).error ??
          "Payment could not be completed",
      );
    return r.json();
  }
  async function pay(success: boolean) {
    setBusy(true);
    setError("");
    try {
      if (mock) {
        await post("mock", { success });
        router.push("/checkout/" + code + (success ? "/success" : "/failed"));
        return;
      }
      const data = await post("razorpay/order", {});
      if (!(window as GatewayWindow).Razorpay)
        await new Promise<void>((resolve, reject) => {
          const script = document.createElement("script");
          script.src = "https://checkout.razorpay.com/v1/checkout.js";
          script.onload = () => resolve();
          script.onerror = () => reject(Error("Unable to load checkout"));
          document.head.append(script);
        });
      const Gateway = (window as GatewayWindow).Razorpay!;
      new Gateway({
        key: data.key,
        amount: data.amount,
        currency: "INR",
        name: APP_NAME,
        order_id: data.order,
        handler: async (result: object) => {
          try {
            await post("razorpay/verify", result);
            router.push("/checkout/" + code + "/success");
          } catch (e) {
            setError(e instanceof Error ? e.message : "Awaiting verification");
          }
        },
      }).open();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Payment unavailable");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="stack">
      <p aria-live="off">
        {left === 0
          ? "Hold expired"
          : "Time remaining · " +
            (left === null
              ? "…"
              : Math.floor(left / 60) +
                ":" +
                String(left % 60).padStart(2, "0"))}
      </p>
      {mock ? (
        <Sheet
          title="Test payment"
          trigger={
            <Button variant="primary" disabled={busy || left === 0}>
              Pay {money(amount)}
            </Button>
          }
        >
          <div className="stack">
            <p>Mock checkout · No money will be charged.</p>
            <Button disabled={busy || left === 0} onClick={() => pay(true)}>
              Simulate success
            </Button>
            <Button
              variant="ghost"
              disabled={busy || left === 0}
              onClick={() => pay(false)}
            >
              Simulate failure
            </Button>
            {error && <p role="alert">{error}</p>}
          </div>
        </Sheet>
      ) : (
        <Button
          disabled={busy || left === 0}
          variant="primary"
          onClick={() => pay(true)}
        >
          Pay {money(amount)}
        </Button>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
