import { createHmac } from "node:crypto";
import { it, expect } from "vitest";
import { validSignature } from "@/features/payments/signature";
it("checks checkout order and payment IDs together", () => {
  const raw = "order_demo|pay_demo",
    secret = "test-only-key",
    sig = createHmac("sha256", secret).update(raw).digest("hex");
  expect(validSignature(raw, sig, secret)).toBe(true);
  expect(validSignature(raw + "x", sig, secret)).toBe(false);
  expect(validSignature(raw, sig, "different")).toBe(false);
});
it("verifies exact webhook bytes and rejects malformed signatures", () => {
  const raw = '{ "event": "payment.captured" }',
    sig = createHmac("sha256", "key").update(raw).digest("hex");
  expect(validSignature(raw, sig, "key")).toBe(true);
  expect(validSignature(JSON.stringify(JSON.parse(raw)), sig, "key")).toBe(
    false,
  );
  for (const v of ["abcd", null, "z".repeat(64)])
    expect(validSignature(raw, v, "key")).toBe(false);
});
