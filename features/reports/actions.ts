"use server";
import { z } from "zod";
import { requireRole } from "@/lib/rbac";
import { db } from "@/lib/prisma";
import { data } from "@/lib/forms";
import { audit } from "@/lib/audit";
import { REPORT_REASONS } from "./reasons";


const schema = z
  .object({
    reason: z.enum(REPORT_REASONS, { message: "Choose a reason" }),
    details: z.string().trim().max(2000).default(""),
  })
  .refine((v) => v.reason !== "Other" || v.details.length >= 10, {
    message: "Tell us a little more (at least 10 characters)",
    path: ["details"],
  });

/** Report a creator profile, portfolio item or review. */
export async function submitReport(
  targetType: "CREATOR" | "PORTFOLIO" | "REVIEW",
  targetId: string,
  f: FormData,
) {
  const u = await requireRole("CLIENT", "CREATOR");
  const p = schema.safeParse(data(f));
  if (!p.success) return { error: p.error.issues[0].message };
  const id = z.string().max(40).parse(targetId);
  const creatorId =
    targetType === "CREATOR"
      ? (await db.creatorProfile.findUnique({ where: { id }, select: { id: true } }))?.id
      : targetType === "PORTFOLIO"
        ? (await db.portfolioItem.findUnique({ where: { id }, select: { creatorId: true } }))?.creatorId
        : (await db.review.findUnique({ where: { id }, select: { creatorId: true } }))?.creatorId;
  if (!creatorId) return { error: "This content is no longer available" };
  if (u.creator?.id === creatorId) return { error: "You cannot report your own profile" };
  const open = await db.report.findFirst({
    where: { reporterId: u.id, targetType, targetId: id, status: "OPEN" },
  });
  if (open) return { success: "You have already reported this. Our team is reviewing it." };
  await db.$transaction(async (tx) => {
    const r = await tx.report.create({
      data: { reporterId: u.id, targetType, targetId: id, creatorId, ...p.data },
    });
    await audit(tx, u.id, "REPORT_CREATED", "Report", r.id, { targetType, targetId: id });
  });
  return { success: "Thanks. Our team will review this report." };
}
