import { ownedEnquiry } from "@/lib/rbac";
import { db } from "@/lib/prisma";
import { z } from "zod";
import { notify } from "@/lib/notify";
type Ctx = { params: Promise<{ id: string }> };
export async function GET(_: Request, { params }: Ctx) {
  const { e } = await ownedEnquiry((await params).id);
  return Response.json(
    await db.message.findMany({
      where: { enquiryId: e.id },
      orderBy: { createdAt: "asc" },
      select: { id: true, body: true, createdAt: true, sender: { select: { name: true } } },
    }),
  );
}
export async function POST(req: Request, { params }: Ctx) {
  const { u, e } = await ownedEnquiry((await params).id, ["CLIENT", "CREATOR"]);
  const p = z
    .object({ body: z.string().trim().min(1).max(3000) })
    .safeParse(await req.json().catch(() => null));
  if (!p.success) return new Response(null, { status: 400 });
  await db.$transaction(async (tx) => {
    await tx.message.create({ data: { body: p.data.body, enquiryId: e.id, senderId: u.id } });
    await tx.enquiry.update({ where: { id: e.id }, data: { updatedAt: new Date() } });
    const [to, role] = u.role === "CLIENT" ? [e.creator.userId, "creator"] : [e.client.userId, "client"];
    await notify(tx, to, "Message from " + u.name, p.data.body.slice(0, 120), `/${role}/messages/${e.id}`, "MESSAGE");
  });
  return Response.json({ ok: true });
}
