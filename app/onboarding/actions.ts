"use server";
import { enqueueMany, enqueueSync } from "@/lib/sheets/outbox";
import { z } from "zod";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/rbac";
import { db } from "@/lib/prisma";
import { data, httpsUrl, textField } from "@/lib/forms";
import { settings } from "@/lib/settings";
import {
  profileFields,
  workFields,
  serviceFields,
  rulesFields,
  payoutFields,
  decode,
} from "@/lib/profile-fields";
import { notify } from "@/lib/notify";
import { phoneSchema } from "@/lib/validation/phone";
import { getCities } from "@/lib/cities";
import { ID_KINDS, readIdFile, saveIdDocument } from "@/lib/id-documents";

async function knownCity(name: unknown) {
  const n = String(name ?? "").trim();
  return (await getCities()).find((c) => c.name === n)?.name ?? null;
}
export async function clientStep(step: number, f: FormData) {
  const u = await requireRole("CLIENT");
  if (!u.client || u.onboardingCompletedAt) redirect("/client");
  if (step > u.onboardingStep)
    return { error: "Finish the previous step first" };
  if (step === 1) {
    const phone = phoneSchema.safeParse(data(f));
    if (!phone.success) return { error: phone.error.issues[0].message };
    const city = await knownCity(f.get("city"));
    if (!city) return { error: "Choose your city from the list" };
    const p = z
      .object({ avatarUrl: z.union([httpsUrl, z.literal("")]).optional().default("") })
      .safeParse(data(f));
    if (!p.success) return { error: "Check your avatar URL" };
    await db.user.update({
      where: { id: u.id },
      data: {
        ...phone.data,
        avatarUrl: p.data.avatarUrl || null,
        onboardingStep: 2,
        client: { update: { city } },
      },
    });
    await enqueueSync("User", u.id);
    redirect("/onboarding/client?step=2");
  }
  if (step !== 2) return { error: "Invalid step" };
  const configCategories = (await settings()).categories;
  const interests = z
    .array(textField(80))
    .min(1)
    .safeParse(f.getAll("interest"));
  if (
    !interests.success ||
    interests.data.some((x) => !configCategories.includes(x))
  )
    return { error: "Select at least one category" };
  await db.user.update({
    where: { id: u.id },
    data: {
      onboardingCompletedAt: new Date(),
      onboardingStep: 3,
      client: { update: { interests: interests.data } },
    },
  });
  await enqueueSync("User", u.id);
  redirect("/client?welcome=1");
}
export async function creatorStep(step: number, f: FormData) {
  const u = await requireRole("CREATOR"),
    c = u.creator;
  if (!c || u.onboardingCompletedAt) redirect("/creator");
  if (step > u.onboardingStep || step < 1 || step > 5)
    return { error: "Finish the previous step first" };
  const cid = c.id;
  if (step === 1) {
    const p = profileFields.safeParse(data(f));
    if (!p.success) return { error: p.error.issues[0].message };
    const phone = phoneSchema.safeParse(data(f));
    if (!phone.success) return { error: phone.error.issues[0].message };
    const city = await knownCity(f.get("city"));
    if (!city) return { error: "Choose your service city from the list" };
    const { avatarUrl, ...rest } = p.data;
    const profile = { ...rest, city };
    const existing = await db.creatorProfile.findUnique({
      where: { handle: profile.handle },
    });
    if (existing && existing.id !== cid)
      return { error: "That handle is already taken" };
    await db.user.update({
      where: { id: u.id },
      data: { avatarUrl: avatarUrl || null, ...phone.data, creator: { update: profile } },
    });
  }
  if (step === 2) {
    const cfg = await settings();
    const p = z
      .object({
        categories: z.array(textField(60)).min(1, "Choose at least one category"),
        eventTypes: z.array(textField(80)).min(1, "Choose the event types you cover"),
        styles: z.array(textField(80)).min(1, "Choose at least one style"),
        skills: textField(500),
        radiusKm: z.coerce.number().int().min(5, "Radius must be 5–500 km").max(500, "Radius must be 5–500 km"),
        priceMin: z.coerce.number().int().min(0, "Enter your starting price"),
        priceMax: z.coerce.number().int().positive("Enter your highest price"),
      })
      .refine((v) => v.priceMax >= v.priceMin, { message: "Highest price must be at least the starting price" })
      .safeParse({
        categories: f.getAll("category"),
        eventTypes: f.getAll("eventType"),
        styles: f.getAll("style"),
        skills: f.get("skills"),
        radiusKm: f.get("radiusKm"),
        priceMin: f.get("priceMin"),
        priceMax: f.get("priceMax"),
      });
    if (!p.success) return { error: p.error.issues[0].message };
    if (
      p.data.categories.some((v) => !cfg.categories.includes(v)) ||
      p.data.eventTypes.some((v) => !cfg.eventTypes.includes(v)) ||
      p.data.styles.some((v) => !cfg.styleTags.includes(v))
    )
      return { error: "Choose options from the lists" };
    await db.creatorProfile.update({
      where: { id: cid },
      data: {
        categories: p.data.categories,
        eventTypes: p.data.eventTypes,
        styles: p.data.styles,
        radiusKm: p.data.radiusKm,
        priceMinInPaise: p.data.priceMin * 100,
        priceMaxInPaise: p.data.priceMax * 100,
        skills: p.data.skills
          .split(",")
          .map((x) => x.trim())
          .filter(Boolean),
      },
    });
  }
  if (step === 3) {
    const p = workFields
      .min(3, "Add at least three images")
      .safeParse(decode(f, "portfolio"));
    if (!p.success) return { error: p.error.issues[0].message };
    await db.$transaction([
      db.portfolioItem.deleteMany({ where: { creatorId: cid } }),
      db.portfolioItem.createMany({
        data: p.data.map((v, order) => ({ ...v, order, creatorId: cid })),
      }),
    ]);
  }
  if (step === 4) {
    const p = z
      .array(serviceFields)
      .min(1)
      .max(20)
      .safeParse(decode(f, "services"));
    if (!p.success) return { error: p.error.issues[0].message };
    await db.$transaction([
      db.service.deleteMany({ where: { creatorId: cid } }),
      db.service.createMany({
        data: p.data.map(({ price, ...v }, order) => ({
          ...v,
          order,
          creatorId: cid,
          priceInPaise: Math.round(price * 100),
        })),
      }),
    ]);
  }
  if (step === 5) {
    const p = rulesFields.min(1).safeParse(decode(f, "rules")),
      pay = payoutFields.safeParse(data(f));
    if (!p.success || !pay.success)
      return {
        error: !pay.success
          ? pay.error.issues[0].message
          : "Set at least one valid weekly interval",
      };
    const kind = z.enum(ID_KINDS).safeParse(f.get("idKind"));
    if (!kind.success) return { error: "Choose your ID type" };
    if (f.get("idMasked") !== "on")
      return { error: "Confirm that you have masked your ID number" };
    const file = await readIdFile(f.get("idFile"));
    if ("error" in file) return { error: file.error };
    await saveIdDocument(cid, kind.data, file.buf, file.type);
    await db.$transaction(async (tx) => {
      await tx.availabilityRule.deleteMany({ where: { creatorId: cid } });
      await tx.availabilityRule.createMany({
        data: p.data.map((r) => ({ ...r, creatorId: cid })),
      });
      await tx.creatorProfile.update({
        where: { id: cid },
        data: { ...pay.data, status: "PENDING_REVIEW" },
      });
      await tx.user.update({
        where: { id: u.id },
        data: { onboardingCompletedAt: new Date(), onboardingStep: 6 },
      });
      const admins = await tx.user.findMany({
        where: { role: "ADMIN", status: "ACTIVE" },
      });
      for (const a of admins)
        await notify(
          tx,
          a.id,
          "Creator awaiting review",
          u.name + " submitted a profile.",
          "/admin/creators",
          "APPROVAL",
        );
    });
    await enqueueMany([["User", u.id], ["Creator", u.id]]);
    redirect("/creator?submitted=1");
  }
  await db.user.update({
    where: { id: u.id },
    data: { onboardingStep: Math.max(u.onboardingStep, step + 1) },
  });
  await enqueueMany([["User", u.id], ["Creator", u.id]]);
  revalidatePath("/onboarding/creator");
  redirect("/onboarding/creator?step=" + (step + 1));
}
