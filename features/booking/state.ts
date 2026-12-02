import type { BookingStatus } from "@prisma/client";
/** Bookings that still need someone to act; an account with these cannot close. */
export const ACTIVE_STATUSES: BookingStatus[] = [
  "REQUESTED",
  "QUOTED",
  "PENDING_PAYMENT",
  "CONFIRMED",
  "IN_PROGRESS",
  "DELIVERED",
  "DISPUTED",
];
export type Actor = "CLIENT" | "CREATOR" | "ADMIN" | "SYSTEM" | "PAYMENT";
/** A request with no creator reply after this long expires. */
export const REQUEST_TTL_MS = 48 * 3600000;
/** A quotation is valid for this long unless the creator picks an earlier date. */
export const QUOTE_TTL_MS = 48 * 3600000;
/** Statuses that never hold the slot. */
export const RELEASED_STATUSES: BookingStatus[] = ["CANCELLED", "REFUNDED", "DECLINED", "EXPIRED"];
export type Event =
  | "quote"
  | "decline"
  | "acceptQuote"
  | "declineQuote"
  | "pay"
  | "expire"
  | "cancel"
  | "start"
  | "deliver"
  | "accept"
  | "auto"
  | "dispute"
  | "resolve"
  | "refund";
export function nextState(
  from: BookingStatus,
  event: Event,
  actor: Actor,
  refundable = true,
): BookingStatus | null {
  if (from === "REQUESTED" || from === "QUOTED") {
    if (event === "quote" && actor === "CREATOR") return "QUOTED";
    if (event === "expire" && actor === "SYSTEM") return "EXPIRED";
    if (event === "cancel" && ["CLIENT", "ADMIN"].includes(actor)) return "CANCELLED";
  }
  if (from === "REQUESTED" && event === "decline" && actor === "CREATOR") return "DECLINED";
  if (from === "QUOTED" && actor === "CLIENT") {
    if (event === "acceptQuote") return "PENDING_PAYMENT";
    if (event === "declineQuote") return "DECLINED";
  }
  if (from === "PENDING_PAYMENT") {
    if (event === "pay" && actor === "PAYMENT") return "CONFIRMED";
    if (
      (event === "expire" && actor === "SYSTEM") ||
      (event === "cancel" && ["ADMIN", "CLIENT"].includes(actor))
    )
      return "CANCELLED";
  }
  if (from === "CONFIRMED") {
    if (event === "start" && actor === "CREATOR") return "IN_PROGRESS";
    if (event === "cancel") {
      if (actor === "CLIENT") return refundable ? "REFUNDED" : "CANCELLED";
      if (actor === "CREATOR") return "REFUNDED";
      if (actor === "ADMIN") return "CANCELLED";
    }
  }
  if (from === "IN_PROGRESS" && event === "deliver" && actor === "CREATOR")
    return "DELIVERED";
  if (from === "DELIVERED") {
    if (
      (event === "accept" && actor === "CLIENT") ||
      (event === "auto" && actor === "SYSTEM")
    )
      return "COMPLETED";
    if (event === "dispute" && actor === "CLIENT") return "DISPUTED";
  }
  if (from === "DISPUTED" && event === "resolve" && actor === "ADMIN")
    return "COMPLETED";
  if (
    actor === "ADMIN" &&
    event === "refund" &&
    [
      "CONFIRMED",
      "IN_PROGRESS",
      "DELIVERED",
      "DISPUTED",
      "CANCELLED",
      "COMPLETED",
    ].includes(from)
  )
    return "REFUNDED";
  if (
    actor === "ADMIN" &&
    event === "cancel" &&
    ["IN_PROGRESS", "DELIVERED", "DISPUTED"].includes(from)
  )
    return "CANCELLED";
  return null;
}
