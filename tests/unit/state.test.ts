import { it, expect } from "vitest";
import { BookingStatus } from "@prisma/client";
import { nextState, type Actor, type Event } from "@/features/booking/state";
const allowed: Record<string, string> = {};
function allow(from: string, event: string, roles: string[], to: string) {
  for (const role of roles) allowed[[from, event, role].join("/")] = to;
}
for (const s of ["REQUESTED", "QUOTED"]) {
  allow(s, "quote", ["CREATOR"], "QUOTED");
  allow(s, "expire", ["SYSTEM"], "EXPIRED");
  allow(s, "cancel", ["CLIENT", "ADMIN"], "CANCELLED");
}
allow("REQUESTED", "decline", ["CREATOR"], "DECLINED");
allow("QUOTED", "acceptQuote", ["CLIENT"], "PENDING_PAYMENT");
allow("QUOTED", "declineQuote", ["CLIENT"], "DECLINED");
allow("PENDING_PAYMENT", "pay", ["PAYMENT"], "CONFIRMED");
allow("PENDING_PAYMENT", "expire", ["SYSTEM"], "CANCELLED");
allow("PENDING_PAYMENT", "cancel", ["ADMIN", "CLIENT"], "CANCELLED");
allow("CONFIRMED", "start", ["CREATOR"], "IN_PROGRESS");
allow("CONFIRMED", "cancel", ["CLIENT", "CREATOR"], "REFUNDED");
allow("CONFIRMED", "cancel", ["ADMIN"], "CANCELLED");
allow("IN_PROGRESS", "deliver", ["CREATOR"], "DELIVERED");
allow("DELIVERED", "accept", ["CLIENT"], "COMPLETED");
allow("DELIVERED", "auto", ["SYSTEM"], "COMPLETED");
allow("DELIVERED", "dispute", ["CLIENT"], "DISPUTED");
allow("DISPUTED", "resolve", ["ADMIN"], "COMPLETED");
for (const s of [
  "CONFIRMED",
  "IN_PROGRESS",
  "DELIVERED",
  "DISPUTED",
  "CANCELLED",
  "COMPLETED",
])
  allow(s, "refund", ["ADMIN"], "REFUNDED");
for (const s of ["IN_PROGRESS", "DELIVERED", "DISPUTED"])
  allow(s, "cancel", ["ADMIN"], "CANCELLED");
for (const state of Object.values(BookingStatus))
  it("checks every actor and event from " + state, () => {
    for (const event of [
      "quote",
      "decline",
      "acceptQuote",
      "declineQuote",
      "pay",
      "expire",
      "cancel",
      "start",
      "deliver",
      "accept",
      "auto",
      "dispute",
      "resolve",
      "refund",
    ] as Event[])
      for (const actor of [
        "CLIENT",
        "CREATOR",
        "ADMIN",
        "SYSTEM",
        "PAYMENT",
      ] as Actor[])
        expect(
          nextState(state, event, actor),
          [state, event, actor].join("/"),
        ).toBe(allowed[[state, event, actor].join("/")] ?? null);
  });
it("charges a late client cancellation and refunds a creator cancellation", () => {
  expect(nextState("CONFIRMED", "cancel", "CLIENT", false)).toBe("CANCELLED");
  expect(nextState("CONFIRMED", "cancel", "CREATOR", false)).toBe("REFUNDED");
});
