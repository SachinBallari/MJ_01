import type { Prisma } from "@prisma/client";
export function notify(
  tx: Prisma.TransactionClient,
  userId: string,
  title: string,
  body: string,
  href: string,
  type = "BOOKING",
) {
  return tx.notification.create({ data: { userId, type, title, body, href } });
}
