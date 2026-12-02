import { z } from "zod";
import {
  parsePhoneNumberFromString,
  isSupportedCountry,
  type CountryCode,
} from "libphonenumber-js/max";

export const DEFAULT_COUNTRY: CountryCode = "IN";

export function countryName(code: string | undefined) {
  if (!code) return "";
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}

export const phoneMessage = (country?: string) =>
  `Enter a valid ${countryName(country || DEFAULT_COUNTRY)} mobile number.`;

/**
 * Validate a phone number as a mobile number. Returns the E.164 form and ISO
 * country, or an error message naming the country.
 */
export function checkPhone(
  raw: string,
  country: string = DEFAULT_COUNTRY,
):
  | { ok: true; phone: string; phoneCountry: string }
  | { ok: false; error: string } {
  const fallback = isSupportedCountry(country) ? country : DEFAULT_COUNTRY;
  const parsed = parsePhoneNumberFromString(raw.trim(), fallback);
  if (!parsed || !parsed.isValid())
    return { ok: false, error: phoneMessage(parsed?.country ?? fallback) };
  const type = parsed.getType();
  if (type && type !== "MOBILE" && type !== "FIXED_LINE_OR_MOBILE")
    return { ok: false, error: phoneMessage(parsed.country ?? fallback) };
  return {
    ok: true,
    phone: parsed.number,
    phoneCountry: parsed.country ?? fallback,
  };
}

/** Shared server schema: { phone, phoneCountry } → normalised E.164. */
export const phoneSchema = z
  .object({
    phone: z.string().trim().min(1, phoneMessage()).max(32),
    phoneCountry: z.string().trim().max(2).optional().default(DEFAULT_COUNTRY),
  })
  .transform((v, ctx) => {
    const r = checkPhone(v.phone, v.phoneCountry || DEFAULT_COUNTRY);
    if (!r.ok) {
      ctx.addIssue({ code: "custom", message: r.error, path: ["phone"] });
      return z.NEVER;
    }
    return { phone: r.phone, phoneCountry: r.phoneCountry };
  });

/** For migrating legacy rows: E.164 or null. */
export function normaliseLegacyPhone(raw: string | null | undefined) {
  if (!raw) return null;
  const r = checkPhone(raw, DEFAULT_COUNTRY);
  return r.ok ? r : null;
}

export function isValidStoredPhone(phone: string | null | undefined) {
  return !!phone && checkPhone(phone).ok;
}

/** Display form, e.g. "+91 98765 43210" (same output as formatPhoneNumberIntl). */
export function formatPhone(phone: string | null | undefined) {
  if (!phone) return "";
  return parsePhoneNumberFromString(phone)?.formatInternational() ?? phone;
}
