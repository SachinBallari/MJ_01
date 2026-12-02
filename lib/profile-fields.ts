import { z } from "zod";
import { httpsUrl, textField } from "./forms";
export const handleField = z
  .string()
  .trim()
  .toLowerCase()
  .min(3)
  .max(48)
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    "Use lowercase letters, digits and single hyphens",
  );
export const profileFields = z.object({
  handle: handleField,
  headline: textField(120),
  bio: textField(2000),
  city: textField(80),
  yearsExperience: z.coerce.number().int().min(0).max(70),
  languages: z
    .string()
    .min(1)
    .max(300)
    .transform((x) =>
      x
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
    ),
  avatarUrl: z.union([httpsUrl, z.literal("")]).optional(),
});
export const workFields = z
  .array(z.object({ mediaUrl: httpsUrl, title: textField(180) }))
  .max(40);
export const serviceFields = z.object({
  title: textField(120),
  description: z.string().trim().max(2000).default(""),
  category: textField(80),
  price: z.coerce.number().positive().max(1000000),
  durationMinutes: z.coerce.number().int().min(15).max(720),
  deliveryDays: z.coerce.number().int().min(1).max(365),
  inclusions: z
    .string()
    .max(1600)
    .transform((x) =>
      x
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    ),
});
export const rulesFields = z
  .array(
    z
      .object({
        weekday: z.number().int().min(0).max(6),
        startMinute: z.number().int().min(0).max(1439),
        endMinute: z.number().int().max(1440),
      })
      .refine(
        (v) => v.endMinute > v.startMinute,
        "End time must follow start time",
      ),
  )
  .max(7);
export const payoutFields = z
  .object({
    payoutUpiId: z
      .string()
      .trim()
      .max(100)
      .regex(/^(?:[a-zA-Z0-9._-]+@[a-zA-Z]+)?$/),
    payoutBankName: z.string().trim().max(90),
    payoutAccountLast4: z.string().regex(/^(?:\d{4})?$/),
  })
  .refine(
    (v) => v.payoutUpiId || (v.payoutBankName && v.payoutAccountLast4),
    "Enter a UPI ID or bank name and last four digits",
  );
export function decode(f: FormData, key: string) {
  try {
    return JSON.parse(String(f.get(key)));
  } catch {
    return null;
  }
}
