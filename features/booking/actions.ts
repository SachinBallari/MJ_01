"use server";
import { enqueueSync } from "@/lib/sheets/outbox";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { ownedBooking } from "@/lib/rbac";
import { db } from "@/lib/prisma";
import { data, httpsUrl, textField } from "@/lib/forms";
import { redirect } from "next/navigation";
import { fromZonedTime } from "date-fns-tz";
import { transition } from "./transition";
import { QUOTE_TTL_MS } from "./state";
import { zone } from "@/lib/format";
import { audit } from "@/lib/audit";
export async function changeBooking(code: string, f: FormData) {
  const { u } = await ownedBooking(code);
  const p = z
    .object({
      event: z.enum([
        "decline",
        "acceptQuote",
        "declineQuote",
        "cancel",
        "start",
        "deliver",
        "accept",
        "dispute",
        "resolve",
        "refund",
      ]),
      note: z.string().trim().max(1000).optional(),
      link: z.union([httpsUrl, z.literal("")]).optional(),
    })
    .safeParse(data(f));
  if (!p.success) return { error: "Invalid booking action or delivery URL" };
  if (
    ((u.role === "CREATOR" && p.data.event === "cancel") ||
      p.data.event === "dispute" ||
      p.data.event === "decline" ||
      p.data.event === "declineQuote" ||
      u.role === "ADMIN") &&
    !p.data.note
  )
    return { error: "Enter a reason" };
  try {
    await transition({ code, actor: u.role, id: u.id, ...p.data });
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "Unable to update booking",
    };
  }
  revalidatePath("/" + u.role.toLowerCase());
  if (p.data.event === "acceptQuote") redirect("/checkout/" + code);
  return { success: "Booking updated" };
}

const rupees = z.coerce.number().positive().max(10_000_000);
const quoteSchema = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("listed") }),
  z.object({
    mode: z.literal("custom"),
    message: z.string().trim().max(2000).default(""),
    validUntil: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a validity date"),
    label: z.array(z.string().trim().min(1, "Name every line item").max(120)).min(1).max(20),
    amount: z.array(rupees).min(1).max(20),
  }),
]);

/** Creator: accept at the listed price, or send a quotation with line items. */
export async function quoteBooking(code: string, f: FormData) {
  const { u, b } = await ownedBooking(code, ["CREATOR"]);
  const raw = {
    ...data(f),
    label: f.getAll("label").map(String),
    amount: f.getAll("amount").map(String),
  };
  const p = quoteSchema.safeParse(raw);
  if (!p.success) return { error: p.error.issues[0]?.message ?? "Check the quotation" };
  const now = Date.now();
  let quote;
  if (p.data.mode === "listed") {
    const service = await db.service.findUniqueOrThrow({ where: { id: b.serviceId } });
    quote = {
      amountInPaise: service.priceInPaise,
      items: [{ label: service.title, amountInPaise: service.priceInPaise }],
      message: "Accepted at the listed price.",
      validUntil: new Date(Math.min(now + QUOTE_TTL_MS, +b.startAt)),
    };
  } else {
    const d = p.data;
    if (d.label.length !== d.amount.length) return { error: "Each line item needs an amount" };
    const items = d.label.map((label, i) => ({
      label,
      amountInPaise: Math.round(d.amount[i] * 100),
    }));
    const endOfDay = fromZonedTime(d.validUntil + "T23:59:59", zone);
    quote = {
      amountInPaise: items.reduce((a, x) => a + x.amountInPaise, 0),
      items,
      message: d.message,
      validUntil: new Date(Math.min(+endOfDay, +b.startAt)),
    };
  }
  try {
    await transition({ code, actor: "CREATOR", id: u.id, event: "quote", quote });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Unable to send the quotation" };
  }
  revalidatePath("/creator");
  return { success: p.data.mode === "listed" ? "Accepted at the listed price" : "Quotation sent" };
}

export async function reviewBooking(code: string, f: FormData) {
  const { u, b } = await ownedBooking(code, ["CLIENT"]);
  const p = z
    .object({
      rating: z.coerce.number().int().min(1).max(5),
      comment: textField(2000),
    })
    .safeParse(data(f));
  if (!p.success || b.status !== "COMPLETED" || b.review)
    return { error: "A completed booking can be reviewed once" };
  await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "CreatorProfile" WHERE id=${b.creatorId} FOR UPDATE`;
    await tx.review.create({
      data: {
        ...p.data,
        bookingId: b.id,
        clientId: b.clientId,
        creatorId: b.creatorId,
      },
    });
    const r = await tx.review.aggregate({
      where: { creatorId: b.creatorId, isHidden: false },
      _count: true,
      _avg: { rating: true },
    });
    await tx.creatorProfile.update({
      where: { id: b.creatorId },
      data: { ratingAvg: r._avg.rating ?? 0, ratingCount: r._count },
    });
    await audit(tx, u.id, "REVIEW_CREATED", "Booking", b.id);
  });
  await enqueueSync("Creator", b.creator.userId);
  revalidatePath("/client/bookings/" + code);
  return { success: "Review published" };
}
