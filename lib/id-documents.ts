import "server-only";
import { randomUUID } from "node:crypto";
import { put, get } from "@vercel/blob";
import { db } from "./prisma";
import { env } from "./env";

export const ID_KINDS = ["Aadhaar", "PAN", "Driving licence", "Passport", "Voter ID"] as const;
export const ID_MAX_BYTES = 5 * 1024 * 1024;
const TYPES: Record<string, (b: Buffer) => boolean> = {
  "image/jpeg": (b) => b.subarray(0, 3).toString("hex") === "ffd8ff",
  "image/png": (b) => b.subarray(0, 8).toString("hex") === "89504e470d0a1a0a",
  "image/webp": (b) => b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP",
  "application/pdf": (b) => b.subarray(0, 5).toString() === "%PDF-",
};

/** Check type, size and magic bytes; returns the bytes or an error. */
export async function readIdFile(f: FormDataEntryValue | null) {
  if (!(f instanceof File) || !f.size) return { error: "Upload a photo or PDF of your ID" } as const;
  if (f.size > ID_MAX_BYTES) return { error: "The ID file must be 5 MB or smaller" } as const;
  const check = TYPES[f.type];
  const buf = Buffer.from(await f.arrayBuffer());
  if (!check || !check(buf)) return { error: "Upload a JPG, PNG, WebP or PDF file" } as const;
  return { buf, type: f.type } as const;
}

/** Stores an ID privately: Vercel Blob (private access) when configured, else in the database. */
export async function saveIdDocument(creatorId: string, kind: string, buf: Buffer, contentType: string) {
  let blobPath: string | null = null;
  if (env.BLOB_READ_WRITE_TOKEN) {
    const r = await put(`id-documents/${creatorId}/${randomUUID()}`, buf, {
      access: "private",
      contentType,
      addRandomSuffix: false,
    });
    blobPath = r.pathname;
  }
  const row = { kind, contentType, blobPath, data: blobPath ? null : new Uint8Array(buf) };
  await db.idDocument.upsert({ where: { creatorId }, update: row, create: { creatorId, ...row } });
}

/** Admin-only reader used by the verification page's document route. */
export async function loadIdDocument(creatorId: string) {
  const d = await db.idDocument.findUnique({ where: { creatorId } });
  if (!d) return null;
  if (d.blobPath) {
    const r = await get(d.blobPath, { access: "private" });
    return r ? { contentType: d.contentType, body: r.stream as ReadableStream } : null;
  }
  return d.data ? { contentType: d.contentType, body: Buffer.from(d.data) } : null;
}
