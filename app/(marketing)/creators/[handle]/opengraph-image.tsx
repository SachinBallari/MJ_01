import { APP_NAME } from "@/lib/config";
import { notFound } from "next/navigation";
import { og } from "@/lib/og";
import { db } from "@/lib/prisma";
import { publicCreator } from "@/lib/discovery";
export const dynamic = "force-dynamic";
export const alt = ("Creator profile on " + APP_NAME);
export const contentType = "image/png";
export default async function Image({
  params,
}: {
  params: Promise<{ handle: string }>;
}) {
  const c = await db.creatorProfile.findFirst({
    where: { ...publicCreator, handle: (await params).handle },
    include: { user: true },
  });
  if (!c) notFound();
  return og(c.user.name, c.headline + " · " + c.city);
}
