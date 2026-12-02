import type { MetadataRoute } from "next";
import { db } from "@/lib/prisma";
import { publicCreator } from "@/lib/discovery";
import { env } from "@/lib/env";
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const rows = await db.creatorProfile.findMany({
    where: publicCreator,
    select: { handle: true, updatedAt: true },
  });
  return [
    ...["", "/creators", "/pricing", "/how-it-works", "/terms", "/privacy"].map(
      (path) => ({ url: env.AUTH_URL + path }),
    ),
    ...rows.map((c) => ({
      url: env.AUTH_URL + "/creators/" + c.handle,
      lastModified: c.updatedAt,
    })),
  ];
}
