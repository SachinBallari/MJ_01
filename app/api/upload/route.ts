import { put } from "@vercel/blob";
import { randomUUID } from "node:crypto";
import { requireRole } from "@/lib/rbac";
import { env } from "@/lib/env";
import { z } from "zod";
export async function POST(req: Request) {
  const u = await requireRole("CLIENT", "CREATOR");
  if (
    u.role === "CREATOR" &&
    u.onboardingCompletedAt &&
    u.creator?.status !== "APPROVED" &&
    u.creator?.status !== "REJECTED"
  )
    return Response.json({ error: "Approval required" }, { status: 403 });
  if (!env.BLOB_READ_WRITE_TOKEN)
    return Response.json(
      { error: "Paste an HTTPS image URL" },
      { status: 400 },
    );
  const f = (await req.formData()).get("file");
  const p = z
    .instanceof(File)
    .refine(
      (v) =>
        v.size > 0 &&
        v.size <= 5242880 &&
        ["image/jpeg", "image/png", "image/webp"].includes(v.type),
    )
    .safeParse(f);
  if (!p.success)
    return Response.json(
      { error: "Choose a JPG, PNG or WebP up to 5 MB" },
      { status: 400 },
    );
  const buf = Buffer.from(await p.data.arrayBuffer()),
    type = p.data.type;
  const valid =
    type === "image/png"
      ? buf.subarray(0, 8).toString("hex") === "89504e470d0a1a0a"
      : type === "image/webp"
        ? buf.toString("ascii", 0, 4) === "RIFF" &&
          buf.toString("ascii", 8, 12) === "WEBP"
        : buf.subarray(0, 3).toString("hex") === "ffd8ff";
  if (!valid)
    return Response.json({ error: "Invalid image format" }, { status: 400 });
  const blob = await put(
    "media/" + u.id + "/" + randomUUID() + "." + type.split("/")[1],
    buf,
    { access: "public", contentType: type },
  );
  return Response.json({ url: blob.url });
}
