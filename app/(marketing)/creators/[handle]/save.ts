"use server";
import { requireRole } from "@/lib/rbac";
import { db } from "@/lib/prisma";
import { publicCreator } from "@/lib/discovery";
import { revalidatePath } from "next/cache";
import { z } from "zod";
export async function save(id: string) {
  const u = await requireRole("CLIENT");
  if (!u.client) return;
  const c = await db.creatorProfile.findFirstOrThrow({
    where: { ...publicCreator, id: z.string().parse(id) },
  });
  const key = { clientId: u.client.id, creatorId: c.id };
  if (await db.savedCreator.findUnique({ where: { clientId_creatorId: key } }))
    await db.savedCreator.deleteMany({ where: key });
  else
    await db.savedCreator.upsert({
      where: { clientId_creatorId: key },
      update: {},
      create: key,
    });
  revalidatePath("/creators/" + c.handle);
  revalidatePath("/client/shortlist");
}
