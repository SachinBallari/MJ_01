"use server";
import { enqueueMany, enqueueSync } from "@/lib/sheets/outbox";
import { APP_NAME } from "@/lib/config";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/prisma";
import { requireRole } from "@/lib/rbac";
import { data, textField } from "@/lib/forms";
import { audit } from "@/lib/audit";
import { notify } from "@/lib/notify";
import { email } from "@/lib/email";
const finish = (msg: string) => {
  revalidatePath("/admin", "layout");
  return { success: msg };
};
export async function moderateCreator(id: string, f: FormData) {
  const actor = await requireRole("ADMIN"),
    p = z
      .object({
        op: z.enum([
          "approve",
          "reject",
          "suspend",
          "reactivate",
          "feature",
          "unfeature",
        ]),
        reason: z.string().trim().max(1000).optional(),
      })
      .safeParse(data(f));
  if (!p.success) return { error: "Invalid creator action" };
  const { op, reason } = p.data;
  if (op === "reject" && !reason)
    return { error: "Give a reason for rejection" };
  const c = await db.creatorProfile.findUniqueOrThrow({
    where: { id },
    include: { user: true },
  });
  if (op === "approve" && c.status === "DRAFT")
    return { error: "Creator onboarding is incomplete" };
  await db.$transaction(async (tx) => {
    if (op === "suspend" || op === "reactivate")
      await tx.user.update({
        where: { id: c.userId },
        data: {
          status: op === "suspend" ? "SUSPENDED" : "ACTIVE",
          sessionVersion: { increment: 1 },
        },
      });
    else if (op === "approve" || op === "reject")
      await tx.creatorProfile.update({
        where: { id },
        data: {
          status: op === "approve" ? "APPROVED" : "REJECTED",
          rejectionReason: op === "reject" ? reason : null,
          ...(op === "approve" ? { approvedAt: c.approvedAt ?? new Date() } : {}),
        },
      });
    else
      await tx.creatorProfile.update({
        where: { id },
        data: { featured: op === "feature" },
      });
    await audit(tx, actor.id, op.toUpperCase(), "Creator", id, {
      reason: reason ?? "",
      name: c.user.name,
      previousStatus: c.status,
      previousUserStatus: c.user.status,
    });
    await notify(
      tx,
      c.userId,
      "Profile update",
      op + (reason ? " · " + reason : ""),
      "/creator",
      "PROFILE",
    );
  });
  if (op === "reject" || op === "approve")
    await email(
      c.user.email,
      (APP_NAME + " creator profile ") + (op === "approve" ? "approved" : "review"),
      reason ?? "Your creator profile has been approved.",
    );
  await enqueueMany([["Creator", c.userId], ["User", c.userId]]);
  return finish("Creator updated");
}
export async function moderateClient(id: string, f: FormData) {
  const a = await requireRole("ADMIN"),
    p = z.enum(["SUSPENDED", "ACTIVE"]).safeParse(f.get("status"));
  if (!p.success) return { error: "Invalid status" };
  await db.$transaction(async (tx) => {
    const u = await tx.user.update({
      where: { id, role: "CLIENT" },
      data: { status: p.data, sessionVersion: { increment: 1 } },
    });
    await audit(tx, a.id, p.data, "Client", id, { name: u.name });
  });
  await enqueueSync("User", id);
  return finish("Client updated");
}
export async function payOut(id: string, f: FormData) {
  const a = await requireRole("ADMIN"),
    p = textField(140).safeParse(f.get("reference"));
  if (!p.success) return { error: "Enter a payment reference" };
  const ok = await db.$transaction(async (tx) => {
    const r = await tx.payout.updateMany({
      where: { id, status: "PENDING", booking: { status: "COMPLETED" } },
      data: { status: "PAID", paidAt: new Date(), reference: p.data },
    });
    if (!r.count) return false;
    await audit(tx, a.id, "PAYOUT_PAID", "Payout", id, { reference: p.data });
    const v = await tx.payout.findUniqueOrThrow({
      where: { id },
      include: { creator: true },
    });
    await notify(
      tx,
      v.creator.userId,
      "Payout marked paid",
      p.data,
      "/creator/earnings",
      "PAYOUT",
    );
    return true;
  });
  return ok
    ? finish("Payout marked paid")
    : { error: "This payout is no longer pending" };
}
export async function moderateReview(id: string, f: FormData) {
  const a = await requireRole("ADMIN"),
    p = z.enum(["hide", "show"]).safeParse(f.get("op"));
  if (!p.success) return { error: "Invalid review action" };
  await db.$transaction(async (tx) => {
    const review = await tx.review.findUniqueOrThrow({ where: { id } });
    await tx.$queryRaw`SELECT id FROM "CreatorProfile" WHERE id=${review.creatorId} FOR UPDATE`;
    await tx.review.update({
      where: { id },
      data: { isHidden: p.data === "hide" },
    });
    const r = await tx.review.aggregate({
      where: { creatorId: review.creatorId, isHidden: false },
      _count: true,
      _avg: { rating: true },
    });
    await tx.creatorProfile.update({
      where: { id: review.creatorId },
      data: { ratingCount: r._count, ratingAvg: r._avg.rating ?? 0 },
    });
    await audit(tx, a.id, p.data.toUpperCase() + "_REVIEW", "Review", id);
  });
  return finish("Review updated");
}
const settingList = textField(1600)
  .transform((value) => [...new Set(value.split(",").map((item) => item.trim()).filter(Boolean))])
  .pipe(z.array(z.string().max(70)).min(1));
export async function saveSettings(f: FormData) {
  const a = await requireRole("ADMIN"),
    p = z
      .object({
        commissionPercent: z.coerce.number().min(0).max(100),
        taxPercent: z.coerce.number().min(0).max(100),
        holdMinutes: z.coerce.number().int().min(1).max(120),
        cancellationWindowHours: z.coerce.number().int().min(0).max(720),
        categories: settingList,
        eventTypes: settingList,
        styleTags: settingList,
      })
      .safeParse(data(f));
  if (!p.success) return { error: p.error.issues[0].message };
  await db.$transaction(async (tx) => {
    for (const [key, value] of Object.entries(p.data))
      await tx.platformSetting.upsert({
        where: { key },
        create: { key, value },
        update: { value },
      });
    await audit(
      tx,
      a.id,
      "SETTINGS_UPDATED",
      "PlatformSetting",
      "platform",
      p.data,
    );
  });
  return finish("Platform settings saved");
}
