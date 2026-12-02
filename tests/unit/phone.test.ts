import { describe, expect, it } from "vitest";
import { checkPhone, normaliseLegacyPhone, phoneSchema } from "@/lib/validation/phone";

describe("phone validation", () => {
  it("accepts an Indian mobile and returns E.164", () => {
    expect(checkPhone("98765 43210", "IN")).toEqual({
      ok: true,
      phone: "+919876543210",
      phoneCountry: "IN",
    });
  });
  it("rejects an invalid Indian number with the country name", () => {
    const r = checkPhone("12345", "IN");
    expect(r).toEqual({ ok: false, error: "Enter a valid India mobile number." });
  });
  it("accepts US and UK mobiles", () => {
    expect(checkPhone("(201) 555-0123", "US")).toMatchObject({ ok: true, phone: "+12015550123" });
    expect(checkPhone("07400 123456", "GB")).toMatchObject({ ok: true, phone: "+447400123456" });
  });
  it("rejects landline-only numbers", () => {
    // 020 is a London landline; 080 a Bengaluru landline.
    expect(checkPhone("020 7946 0018", "GB").ok).toBe(false);
    expect(checkPhone("080 2222 3333", "IN").ok).toBe(false);
  });
  it("names the parsed country in the message", () => {
    expect(checkPhone("+44 20 7946 0018", "IN")).toEqual({
      ok: false,
      error: "Enter a valid United Kingdom mobile number.",
    });
  });
  it("works as a Zod schema", () => {
    expect(phoneSchema.parse({ phone: "+919876543210", phoneCountry: "IN" })).toEqual({
      phone: "+919876543210",
      phoneCountry: "IN",
    });
    expect(phoneSchema.safeParse({ phone: "999", phoneCountry: "IN" }).success).toBe(false);
  });
  it("migrates legacy rows with IN as default", () => {
    expect(normaliseLegacyPhone("9876543210")?.phone).toBe("+919876543210");
    expect(normaliseLegacyPhone("789954532325525656")).toBeNull();
    expect(normaliseLegacyPhone(null)).toBeNull();
  });
});
