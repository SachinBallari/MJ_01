import { createHash, randomBytes } from "node:crypto";

export const RESET_TTL_MS = 30 * 60 * 1000;

export const hashResetToken = (token: string) =>
  createHash("sha256").update(token).digest("hex");

/** A fresh single-use token; only its hash is stored. */
export function newResetToken(now = new Date()) {
  const token = randomBytes(32).toString("base64url");
  return {
    token,
    tokenHash: hashResetToken(token),
    expiresAt: new Date(+now + RESET_TTL_MS),
  };
}

export function resetTokenUsable(
  row: { expiresAt: Date; usedAt: Date | null } | null | undefined,
  now = new Date(),
) {
  return !!row && !row.usedAt && row.expiresAt > now;
}
