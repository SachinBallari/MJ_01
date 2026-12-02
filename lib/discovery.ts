import { db } from "./prisma";
import { Prisma } from "@prisma/client";
import { PersonCard } from "@/components/ui";
export const publicCreator = {
  status: "APPROVED",
  isHidden: false,
  user: { status: "ACTIVE", deletedAt: null },
} satisfies Prisma.CreatorProfileWhereInput;
export const cardInclude = {
  user: { select: { name: true, avatarUrl: true } },
  services: {
    where: { isActive: true },
    orderBy: { priceInPaise: "asc" as const },
  },
  rules: true,
  exceptions: true,
} satisfies Prisma.CreatorProfileInclude;
export type ListedCreator = Prisma.CreatorProfileGetPayload<{
  include: typeof cardInclude;
}>;
export async function listedCreators() {
  return db.creatorProfile.findMany({
    where: publicCreator,
    include: cardInclude,
    orderBy: [{ featured: "desc" }, { ratingAvg: "desc" }, { handle: "asc" }],
  });
}
export type PersonProps = Parameters<typeof PersonCard>[0];
