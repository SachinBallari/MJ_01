"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireRole } from "@/lib/rbac";
import { db } from "@/lib/prisma";
import { data } from "@/lib/forms";
import { publicCreator } from "@/lib/discovery";
import { notify } from "@/lib/notify";

/** Client asks a creator a question before booking; reuses one thread per pair. */
export async function startEnquiry(creatorId: string, f: FormData) {
  const u = await requireRole("CLIENT");
  if (!u.client) redirect("/onboarding/client");
  const p = z.object({ body: z.string().trim().min(1, "Write a message").max(3000) }).safeParse(data(f));
  if (!p.success) return { error: p.error.issues[0].message };
  const c = await db.creatorProfile.findFirst({
    where: { ...publicCreator, id: z.string().max(40).parse(creatorId) },
    select: { id: true, userId: true },
  });
  if (!c) return { error: "This creator is not available" };
  const clientId = u.client.id;
  const e = await db.$transaction(async (tx) => {
    const e = await tx.enquiry.upsert({
      where: { clientId_creatorId: { clientId, creatorId: c.id } },
      update: { updatedAt: new Date() },
      create: { clientId, creatorId: c.id },
    });
    await tx.message.create({ data: { enquiryId: e.id, senderId: u.id, body: p.data.body } });
    await notify(tx, c.userId, "New enquiry from " + u.name, p.data.body.slice(0, 120), "/creator/messages/" + e.id, "MESSAGE");
    return e;
  });
  redirect("/client/messages/" + e.id);
}
