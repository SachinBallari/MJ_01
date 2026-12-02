import { enqueueSync } from "@/lib/sheets/outbox";
import { db } from "@/lib/prisma";
import { settings } from "@/lib/settings";
import { audit } from "@/lib/audit";
import { notify } from "@/lib/notify";
import { email } from "@/lib/email";
import { refundPayment } from "@/features/payments/razorpay";
import { addMinutes } from "date-fns";
import { Prisma } from "@prisma/client";
import { env } from "@/lib/env";
import { pricing } from "./pricing";
import { logOutcome } from "@/lib/matching/search";
import { nextState, type Actor, type Event } from "./state";
export type Quote = {
  amountInPaise: number;
  items: { label: string; amountInPaise: number }[];
  message: string;
  validUntil: Date;
};
type Input = {
  code: string;
  event: Event;
  actor: Actor;
  id: string;
  note?: string;
  link?: string;
  paymentId?: string;
  quote?: Quote;
};
export async function transition(input: Input) {
  const config = await settings();
  const result = await db.$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Booking" WHERE code=${input.code} FOR UPDATE`;
      const b = await tx.booking.findUniqueOrThrow({
        where: { code: input.code },
        include: {
          client: { include: { user: true } },
          creator: { include: { user: true } },
          payment: true,
          payout: true,
        },
      });
      if (
        (input.actor === "CLIENT" && b.client.userId !== input.id) ||
        (input.actor === "CREATOR" &&
          (b.creator.userId !== input.id || b.creator.status !== "APPROVED"))
      )
        throw Error("Booking unavailable");
      if (input.actor === "ADMIN" && !input.note?.trim())
        throw Error("A resolution note is required");
      const now = new Date(),
        pay = b.payment;
      if (
        input.event === "pay" &&
        input.paymentId &&
        pay?.providerPaymentId === input.paymentId &&
        ["CAPTURED", "REFUNDED"].includes(pay.status)
      )
        return null;
      const late =
        input.event === "pay" &&
        input.actor === "PAYMENT" &&
        pay?.provider === "RAZORPAY" &&
        (b.status === "CANCELLED" ||
          (b.status === "PENDING_PAYMENT" &&
            b.holdExpiresAt &&
            b.holdExpiresAt <= now));
      const target = late
        ? "REFUNDED"
        : nextState(
            b.status,
            input.event,
            input.actor,
            +b.startAt - +now >= config.cancellationWindowHours * 3600000,
          );
      if (!target)
        throw Error("This action is unavailable for the booking status");
      const expiresAt =
        b.status === "REQUESTED"
          ? b.requestExpiresAt
          : b.status === "QUOTED"
            ? b.quoteValidUntil
            : b.holdExpiresAt;
      if (
        (input.event === "expire" && (!expiresAt || expiresAt > now)) ||
        (input.event === "auto" &&
          (!b.deliveredAt || +b.deliveredAt + 72 * 3600000 > +now))
      )
        throw Error("This booking is not due");
      if (input.event === "quote") {
        const q = input.quote;
        if (!q || q.amountInPaise <= 0) throw Error("Enter a quotation amount");
        if (q.validUntil <= now) throw Error("Choose a validity date in the future");
        if (q.validUntil > b.startAt) throw Error("The quotation must expire before the event starts");
      }
      if (input.event === "acceptQuote" && (!b.quoteValidUntil || b.quoteValidUntil <= now))
        throw Error("This quotation has expired");
      if (["decline", "declineQuote"].includes(input.event) && !input.note?.trim())
        throw Error("Enter a reason");
      if (
        target === "CONFIRMED" &&
        (!b.holdExpiresAt || b.holdExpiresAt <= now || !input.paymentId)
      )
        throw Error("The payment hold has expired");
      if (target === "REFUNDED") {
        if (
          !pay ||
          (!late && pay.status !== "CAPTURED") ||
          b.payout?.status === "PAID"
        )
          throw Error("Refund unavailable for this payment or settled payout");
        const providerId = input.paymentId ?? pay.providerPaymentId;
        let reference = "mock-" + b.id;
        if (pay.provider === "RAZORPAY") {
          if (!providerId) throw Error("Missing gateway payment reference");
          reference = await refundPayment(
            providerId,
            pay.amountInPaise,
            pay.id,
          );
        }
        await tx.payment.update({
          where: { id: pay.id },
          data: {
            status: "REFUNDED",
            refundedAt: now,
            refundReference: reference,
            providerPaymentId: providerId,
          },
        });
        await tx.payout.deleteMany({
          where: { bookingId: b.id, status: "PENDING" },
        });
      }
      if (target === "CONFIRMED")
        await tx.payment.update({
          where: { bookingId: b.id },
          data: { status: "CAPTURED", providerPaymentId: input.paymentId },
        });
      let lifecycle: Prisma.BookingUpdateInput = {};
      if (input.event === "quote" && input.quote) {
        const q = input.quote;
        lifecycle = {
          ...pricing(q.amountInPaise, config.commissionPercent, config.taxPercent),
          quoteAmountInPaise: q.amountInPaise,
          quoteItems: q.items as Prisma.InputJsonValue,
          quoteMessage: q.message,
          quoteValidUntil: q.validUntil,
          quotedAt: now,
        };
      }
      if (input.event === "acceptQuote") {
        const hold = addMinutes(now, config.holdMinutes);
        lifecycle = { holdExpiresAt: hold };
        await tx.payment.upsert({
          where: { bookingId: b.id },
          update: { status: "CREATED", amountInPaise: b.totalInPaise, providerOrderId: null },
          create: {
            bookingId: b.id,
            provider: env.PAYMENTS_MODE === "mock" ? "MOCK" : "RAZORPAY",
            status: "CREATED",
            amountInPaise: b.totalInPaise,
          },
        });
      }
      if (["decline", "declineQuote"].includes(input.event))
        lifecycle = { declineReason: input.note };
      await tx.booking.update({
        where: { id: b.id },
        data: {
          status: target,
          holdExpiresAt: null,
          ...lifecycle,
          ...(target === "DELIVERED"
            ? { deliveredAt: now, deliveryLink: input.link || null }
            : {}),
          ...(target === "COMPLETED" ? { completedAt: now } : {}),
          ...(["CANCELLED", "REFUNDED"].includes(target)
            ? { cancelledBy: input.id, cancelReason: input.note ?? input.event }
            : {}),
        },
      });
      if (target === "COMPLETED")
        await tx.payout.upsert({
          where: { bookingId: b.id },
          update: {},
          create: {
            creatorId: b.creatorId,
            bookingId: b.id,
            amountInPaise: b.subtotalInPaise - b.platformFeeInPaise,
          },
        });
      await audit(tx, input.id, target, "Booking", b.id, {
        from: b.status,
        note: input.note ?? "",
        event: input.event,
      });
      const title = b.code + " · " + target.toLowerCase().replaceAll("_", " "),
        body = b.serviceTitle + (input.note ? " — " + input.note : "");
      for (const [user, role] of [
        [b.client.user, "client"],
        [b.creator.user, "creator"],
      ] as const)
        await notify(
          tx,
          user.id,
          title,
          body,
          "/" + role + "/bookings/" + b.code,
        );
      return {
        paid: target === "CONFIRMED" ? { matchEventId: b.matchEventId, creatorId: b.creatorId } : null,
        bookingId: b.id,
        emails: [b.client.user.email, b.creator.user.email],
        title,
        body,
      };
    },
    { timeout: 20000 },
  );
  if (result)
    await Promise.allSettled([
      ...result.emails.map((to) => email(to, result.title, result.body)),
      result.paid ? logOutcome(result.paid.matchEventId, "PAID", result.paid.creatorId) : null,
      syncBooking(result.bookingId),
    ]);
  return !!result;
}
export async function releaseHolds(creatorId?: string) {
  const now = new Date();
  const expired = await db.booking.findMany({
    where: {
      creatorId,
      OR: [
        { status: "PENDING_PAYMENT", holdExpiresAt: { lte: now } },
        { status: "REQUESTED", requestExpiresAt: { lte: now } },
        { status: "QUOTED", quoteValidUntil: { lte: now } },
      ],
    },
    select: { code: true, status: true },
  });
  for (const b of expired) {
    try {
      await transition({
        code: b.code,
        actor: "SYSTEM",
        id: "system",
        event: "expire",
      });
    } catch (e) {
      if ((await db.booking.findUnique({ where: { code: b.code } }))?.status === b.status)
        throw e;
    }
  }
  return expired.length;
}

/** Queue the booking and its payment for the Sheets mirror. */
async function syncBooking(bookingId: string) {
  const p = await db.payment.findUnique({ where: { bookingId }, select: { id: true } });
  await enqueueSync("Booking", bookingId);
  if (p) await enqueueSync("Payment", p.id);
}
