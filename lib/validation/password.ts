import { z } from "zod";

export const passwordRules = [
  { id: "length", label: "At least 8 characters", test: (p: string) => p.length >= 8 },
  { id: "letter", label: "A letter", test: (p: string) => /[A-Za-z]/.test(p) },
  { id: "number", label: "A number", test: (p: string) => /\d/.test(p) },
] as const;

/** 0–4: the three required rules plus a bonus for length ≥ 12 or a symbol. */
export function passwordStrength(p: string) {
  const base = passwordRules.filter((r) => r.test(p)).length;
  const bonus = base === 3 && (p.length >= 12 || /[^A-Za-z0-9]/.test(p)) ? 1 : 0;
  return base + bonus;
}

export const passwordSchema = z
  .string()
  .max(72, "Use at most 72 characters")
  .refine((p) => p.length >= 8, "Use at least 8 characters")
  .refine((p) => /[A-Za-z]/.test(p), "Include at least one letter")
  .refine((p) => /\d/.test(p), "Include at least one number");
