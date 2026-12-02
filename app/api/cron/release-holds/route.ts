import { env } from "@/lib/env";
import { db } from "@/lib/prisma";
import { releaseHolds, transition } from "@/features/booking/transition";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  if (req.headers.get("authorization") !== "Bearer " + env.CRON_SECRET)
    return new Response("Unauthorized", { status: 401 });
  const expired = await releaseHolds();
  const due = await db.booking.findMany({
    where: {
      status: "DELIVERED",
      deliveredAt: { lte: new Date(Date.now() - 72 * 3600000) },
    },
    select: { code: true },
  });
  for (const b of due)
    await transition({
      code: b.code,
      event: "auto",
      actor: "SYSTEM",
      id: "system",
    });
  return Response.json({ expired, completed: due.length });
}
