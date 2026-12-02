"use server";
import { enqueueSync } from "@/lib/sheets/outbox";
import { BOOKING_PREFIX } from "@/lib/config";
import { redirect } from "next/navigation";
import { z } from "zod";
import { randomBytes } from "node:crypto";
import { addMinutes } from "date-fns";
import { requireRole } from "@/lib/rbac";
import { db } from "@/lib/prisma";
import { settings } from "@/lib/settings";
import { data } from "@/lib/forms";
import { pricing } from "@/features/booking/pricing";
import { slotsForDay } from "@/features/booking/slots";
import { requestableDay } from "@/features/booking/availability";
import { REQUEST_TTL_MS } from "@/features/booking/state";
import { ist } from "@/lib/format";
import { releaseHolds } from "@/features/booking/transition";
import { publicCreator } from "@/lib/discovery";
import { audit } from "@/lib/audit";
import { notify } from "@/lib/notify";
import { email } from "@/lib/email";
import { isValidStoredPhone } from "@/lib/validation/phone";
import { logOutcome } from "@/lib/matching/search";

/**
 * Client "Request booking": creates a REQUESTED booking that holds the slot
 * for 48 hours while the creator accepts, quotes or declines. The contact
 * phone is copied from the verified account number, never from the form.
 */
export async function requestBooking(handle: string, f: FormData) {
  const u = await requireRole("CLIENT");
  if (!u.client || !u.onboardingCompletedAt) redirect("/onboarding/client");
  if (!isValidStoredPhone(u.phone))
    return { error: "Add a valid mobile number in Settings before requesting a booking." };
  const p = z
    .object({
      service: z.string().max(100),
      start: z.string().datetime(),
      mode: z.enum(["Remote", "On-site"]),
      location: z.string().trim().max(500).optional(),
      eventType: z.string().trim().max(80).optional(),
      notes: z.string().trim().max(2000),
      matchEventId: z.string().max(40).optional(),
    })
    .safeParse(data(f));
  if (!p.success) return { error: "Choose a time and check the session details" };
  const v = p.data;
  if (v.mode === "On-site" && !v.location) return { error: "Add the on-site address" };
  const c = await db.creatorProfile.findFirst({
    where: { ...publicCreator, handle },
    include: { user: { select: { id: true, email: true } } },
  });
  if (!c) return { error: "This creator is not taking bookings right now" };
  await releaseHolds(c.id);
  const config = await settings(),
    code = BOOKING_PREFIX + randomBytes(5).toString("hex").toUpperCase(),
    clientId = u.client.id,
    now = new Date();
  const ok: string | false = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "CreatorProfile" WHERE id=${c.id} FOR UPDATE`;
    const s = await tx.service.findFirst({
      where: { id: v.service, creatorId: c.id, isActive: true },
    });
    if (!s) return false;
    const start = new Date(v.start),
      day = ist(start, "yyyy-MM-dd"),
      end = addMinutes(start, s.durationMinutes);
    const [rules, exceptions, busy] = await Promise.all([
      tx.availabilityRule.findMany({ where: { creatorId: c.id } }),
      tx.availabilityException.findMany({ where: { creatorId: c.id } }),
      tx.booking.findMany({
        where: { creatorId: c.id, startAt: { lt: end }, endAt: { gt: start } },
      }),
    ]);
    if (
      !requestableDay(day, now) ||
      !slotsForDay(day, s.durationMinutes, rules, exceptions, busy, now).includes(v.start)
    )
      return false;
    const enquiry = await tx.enquiry.upsert({
      where: { clientId_creatorId: { clientId, creatorId: c.id } },
      update: {},
      create: { clientId, creatorId: c.id },
    });
    const b = await tx.booking.create({
      data: {
        code,
        clientId,
        creatorId: c.id,
        serviceId: s.id,
        serviceTitle: s.title,
        startAt: start,
        endAt: end,
        status: "REQUESTED",
        // Estimate at the listed price; the accepted quotation replaces it.
        ...pricing(s.priceInPaise, config.commissionPercent, config.taxPercent),
        isRemote: v.mode === "Remote",
        location: v.mode === "On-site" ? v.location : null,
        contactPhone: u.phone,
        eventType: v.eventType || null,
        city: c.city,
        notes: v.notes,
        requestExpiresAt: new Date(Math.min(+now + REQUEST_TTL_MS, +start)),
        matchEventId: v.matchEventId || null,
        enquiryId: enquiry.id,
      },
    });
    await audit(tx, u.id, "REQUESTED", "Booking", b.id, { code });
    await notify(
      tx,
      c.user.id,
      "New booking request " + code,
      s.title + " on " + ist(start) + ". Reply within 48 hours.",
      "/creator/bookings/" + code,
    );
    return b.id;
  });
  if (!ok) return { error: "This slot is no longer available. Choose another time." };
  await Promise.allSettled([
    email(c.user.email, "New booking request " + code, "Open TAGX to accept, quote or decline within 48 hours."),
    logOutcome(v.matchEventId, "REQUEST", c.id),
    enqueueSync("Booking", ok),
  ]);
  redirect("/client/bookings/" + code + "?requested=1");
}
