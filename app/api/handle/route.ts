import { requireRole } from "@/lib/rbac";
import { handleField } from "@/lib/profile-fields";
import { db } from "@/lib/prisma";
export async function GET(req: Request) {
  const u = await requireRole("CREATOR"),
    p = handleField.safeParse(new URL(req.url).searchParams.get("handle"));
  if (!p.success) return Response.json({ available: false });
  const row = await db.creatorProfile.findUnique({
    where: { handle: p.data },
    select: { userId: true },
  });
  return Response.json({ available: !row || row.userId === u.id });
}
