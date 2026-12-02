import { APP_NAME } from "@/lib/config";
import { z } from "zod";
import { DEFAULT_ADMIN_EMAILS, parseAdminEmails } from "./admins";
const schema = z
  .object({
    DATABASE_URL: z.string().url(),
    DIRECT_URL: z.string().url(),
    AUTH_SECRET: z.string().min(32),
    AUTH_URL: z.string().url(),
    ADMIN_EMAILS: z
      .string()
      .default(DEFAULT_ADMIN_EMAILS.join(","))
      .transform((s) => parseAdminEmails(s))
      .pipe(z.array(z.string().email()).min(1, "List at least one admin email")),
    ADMIN_SEED_PASSWORD: z.preprocess(
      (v) => (v === "" ? undefined : v),
      z.string().min(8, "Use at least 8 characters").optional(),
    ),
    /** Local Excel workbook the data mirror is written to (local/dev). */
    EXCEL_FILE_PATH: z.string().optional(),
    /** "excel" or "google"; defaults to excel when EXCEL_FILE_PATH is set. */
    SYNC_TARGET: z.enum(["excel", "google"]).optional(),
    GOOGLE_SHEETS_ID: z.string().optional(),
    GOOGLE_SERVICE_ACCOUNT_EMAIL: z.string().optional(),
    GOOGLE_PRIVATE_KEY: z.string().optional(),
    PAYMENTS_MODE: z.enum(["mock", "razorpay"]).default("mock"),
    RAZORPAY_KEY_ID: z.string().optional(),
    RAZORPAY_KEY_SECRET: z.string().optional(),
    RAZORPAY_WEBHOOK_SECRET: z.string().optional(),
    NEXT_PUBLIC_RAZORPAY_KEY_ID: z.string().optional(),
    BLOB_READ_WRITE_TOKEN: z.string().optional(),
    RESEND_API_KEY: z.string().optional(),
    EMAIL_FROM: z.string().default((APP_NAME + " <noreply@tagx.app>")),
    CRON_SECRET: z.string().min(16),
    NEXT_PUBLIC_APP_NAME: z.string().default(APP_NAME),
    NEXT_PUBLIC_SHOW_DS: z.enum(["0", "1"]).default("0"),
  })
  .superRefine((v, c) => {
    if (v.PAYMENTS_MODE === "razorpay")
      for (const key of [
        "RAZORPAY_KEY_ID",
        "RAZORPAY_KEY_SECRET",
        "RAZORPAY_WEBHOOK_SECRET",
        "NEXT_PUBLIC_RAZORPAY_KEY_ID",
      ] as const)
        if (!v[key])
          c.addIssue({
            code: "custom",
            path: [key],
            message: "Required when PAYMENTS_MODE=razorpay",
          });
  });
const result = schema.safeParse({
  ...process.env,
  DIRECT_URL: process.env.DIRECT_URL || process.env.DATABASE_URL_UNPOOLED,
});
if (!result.success)
  throw new Error(
    (APP_NAME + " environment configuration: ") +
      result.error.issues
        .map((i) => i.path.join(".") + " " + i.message)
        .join(", "),
  );
export const env = result.data;
