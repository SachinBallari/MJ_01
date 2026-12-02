"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/rbac";
import { db } from "@/lib/prisma";
import { publicCreator } from "@/lib/discovery";
import { logOutcome } from "@/lib/matching/search";

/** Toggle a creator on the client's shortlist, remembering the search it came from. */
export async function shortlist(
  creatorId: string,
  search: { query: string; label: string; matchEventId: string | null },
) {
  const u = await requireRole("CLIENT");
  if (!u.client) return;
  const s = z
    .object({ query: z.string().max(2000), label: z.string().max(200), matchEventId: z.string().max(40).nullable() })
    .parse(search);
  const c = await db.creatorProfile.findFirst({ where: { ...publicCreator, id: z.string().max(40).parse(creatorId) } });
  if (!c) return;
  const key = { clientId: u.client.id, creatorId: c.id };
  const existing = await db.savedCreator.findUnique({ where: { clientId_creatorId: key } });
  if (existing) await db.savedCreator.delete({ where: { clientId_creatorId: key } });
  else {
    await db.savedCreator.create({ data: { ...key, searchQuery: s.query, searchLabel: s.label } });
    await logOutcome(s.matchEventId, "SHORTLIST", c.id);
  }
  revalidatePath("/find/results");
  revalidatePath("/client/shortlist");
}
