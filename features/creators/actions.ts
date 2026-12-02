"use server";
import { enqueueMany, enqueueSync } from "@/lib/sheets/outbox";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/prisma";
import { requireApproved, requireRole } from "@/lib/rbac";
import { data, textField } from "@/lib/forms";
import {
  workFields,
  rulesFields,
  profileFields,
  serviceFields,
  decode,
} from "@/lib/profile-fields";
import { notify } from "@/lib/notify";
const done = (page: string) => {
  revalidatePath("/creator/" + page);
  return { success: "Changes saved" };
};
export async function saveService(id: string | null, f: FormData) {
  const c = (await requireApproved()).creator!,
    p = serviceFields.safeParse(data(f));
  if (!p.success) return { error: p.error.issues[0].message };
  const { price, ...v } = p.data;
  const record = { ...v, priceInPaise: Math.round(price * 100) };
  if (id) {
    if (
      !(
        await db.service.updateMany({
          where: { id, creatorId: c.id },
          data: record,
        })
      ).count
    )
      return { error: "Service unavailable" };
  } else
    await db.service.create({
      data: {
        ...record,
        creatorId: c.id,
        order: await db.service.count({ where: { creatorId: c.id } }),
      },
    });
  await enqueueSync("Creator", c.userId);
  return done("services");
}
export async function manageService(id: string, f: FormData) {
  const c = (await requireApproved()).creator!,
    p = z
      .enum(["activate", "deactivate", "delete", "up", "down"])
      .safeParse(f.get("operation"));
  if (!p.success) return { error: "Invalid operation" };
  await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "CreatorProfile" WHERE id=${c.id} FOR UPDATE`;
    const all = await tx.service.findMany({
      where: { creatorId: c.id },
      orderBy: [{ order: "asc" }, { id: "asc" }],
    });
    const i = all.findIndex((x) => x.id === id);
    if (i < 0) throw Error("Service unavailable");
    if (p.data === "delete") {
      if (await tx.booking.count({ where: { serviceId: id } }))
        await tx.service.update({ where: { id }, data: { isActive: false } });
      else await tx.service.delete({ where: { id } });
    } else if (p.data === "up" || p.data === "down") {
      const j = i + (p.data === "up" ? -1 : 1);
      if (j >= 0 && j < all.length) {
        all.splice(j, 0, all.splice(i, 1)[0]);
        for (const [order, s] of all.entries())
          await tx.service.update({ where: { id: s.id }, data: { order } });
      }
    } else
      await tx.service.update({
        where: { id },
        data: { isActive: p.data === "activate" },
      });
  });
  await enqueueSync("Creator", c.userId);
  return done("services");
}
export async function portfolio(f: FormData) {
  const c = (await requireApproved()).creator!,
    p = workFields.safeParse(decode(f, "portfolio"));
  if (!p.success) return { error: p.error.issues[0].message };
  await db.$transaction([
    db.portfolioItem.deleteMany({ where: { creatorId: c.id } }),
    db.portfolioItem.createMany({
      data: p.data.map((x, order) => ({ ...x, order, creatorId: c.id })),
    }),
  ]);
  return done("portfolio");
}
export async function weekly(f: FormData) {
  const c = (await requireApproved()).creator!,
    p = rulesFields.safeParse(decode(f, "rules"));
  if (!p.success) return { error: "Check each time interval" };
  await db.$transaction([
    db.availabilityRule.deleteMany({ where: { creatorId: c.id } }),
    db.availabilityRule.createMany({
      data: p.data.map((x) => ({ ...x, creatorId: c.id })),
    }),
  ]);
  return done("availability");
}
export async function exception(f: FormData) {
  const c = (await requireApproved()).creator!,
    p = z
      .object({
        date: z.string().date(),
        operation: z.enum(["block", "extra", "remove"]),
        from: z.string().optional(),
        until: z.string().optional(),
      })
      .safeParse(data(f));
  if (!p.success) return { error: "Choose a valid date and exception" };
  const date = new Date(p.data.date + "T00:00:00Z"),
    key = { creatorId: c.id, date };
  if (p.data.operation === "remove")
    await db.availabilityException.deleteMany({ where: key });
  else {
    const minute = (s?: string) => {
      if (!s || !/^([01]\d|2[0-3]):[0-5]\d$/.test(s)) return -1;
      const [h, m] = s.split(":").map(Number);
      return h * 60 + m;
    };
    const isBlocked = p.data.operation === "block",
      startMinute = isBlocked ? null : minute(p.data.from),
      endMinute = isBlocked ? null : minute(p.data.until);
    if (!isBlocked && (startMinute! < 0 || endMinute! <= startMinute!))
      return { error: "Choose a valid start and end time" };
    const v = { isBlocked, startMinute, endMinute };
    await db.availabilityException.upsert({
      where: { creatorId_date: key },
      create: { ...v, ...key },
      update: v,
    });
  }
  return done("availability");
}
export async function updateProfile(f: FormData) {
  const u = await requireRole("CREATOR"),
    c = u.creator;
  if (!c || !["APPROVED", "REJECTED"].includes(c.status))
    return { error: "Your profile is under review" };
  const p = profileFields
    .extend({
      skills: textField(500),
      categories: z.array(textField(70)).min(1),
    })
    .safeParse({ ...data(f), categories: f.getAll("category") });
  if (!p.success) return { error: p.error.issues[0].message };
  const { avatarUrl, skills, ...v } = p.data;
  const other = await db.creatorProfile.findFirst({
    where: { handle: v.handle, id: { not: c.id } },
  });
  if (other) return { error: "This handle is already taken" };
  await db.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: u.id },
      data: {
        avatarUrl,
        creator: {
          update: {
            ...v,
            skills: skills.split(",").map((x) => x.trim()),
            ...(c.status === "REJECTED"
              ? { status: "PENDING_REVIEW", rejectionReason: null }
              : {}),
          },
        },
      },
    });
    if (c.status === "REJECTED") {
      const admins = await tx.user.findMany({
        where: { role: "ADMIN", status: "ACTIVE" },
      });
      for (const a of admins)
        await notify(
          tx,
          a.id,
          "Creator resubmitted",
          u.name,
          "/admin/creators",
          "APPROVAL",
        );
    }
  });
  await enqueueMany([["Creator", u.id], ["User", u.id]]);
  return done("profile");
}
