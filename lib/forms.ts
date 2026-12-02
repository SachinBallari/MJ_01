import { z } from "zod";
export type Result = {
  error?: string;
  success?: string;
  navigate?: string;
  /** Development only: a link printed instead of emailed. */
  devLink?: string;
};
export const emailField = z.string().trim().email().max(254).toLowerCase();
export { passwordSchema as passwordField } from "./validation/password";
export const httpsUrl = z
  .string()
  .url()
  .max(2048)
  .refine((s) => s.toLowerCase().startsWith("https://"), "Use an HTTPS URL");
export const textField = (max = 200) => z.string().trim().min(1).max(max);
export const data = (f: FormData) => Object.fromEntries(f.entries());
