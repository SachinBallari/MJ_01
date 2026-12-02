import { describe, expect, it } from "vitest";
import { TABS, bookingRow, loginRow, maskIp, paymentRow, safe, userRow } from "@/lib/sheets/rows";

const user = {
  id: "u1",
  name: "Riya",
  email: "riya@example.com",
  role: "CLIENT",
  status: "ACTIVE",
  phone: "+919876543210",
  createdAt: new Date("2026-12-01T10:00:00Z"),
  lastLoginAt: null,
  onboardingCompletedAt: new Date(),
  deletedAt: null,
  client: { city: "Bengaluru" },
  // Extra fields a caller might pass by mistake must never reach the sheet.
  passwordHash: "$2b$12$secret",
};

describe("sheet rows", () => {
  it("user row matches the header and has no secrets", () => {
    const row = userRow(user);
    expect(row).toHaveLength(TABS.Users.length);
    expect(row.join("|")).not.toContain("secret");
    expect(row[7]).toBe("2026-12-01 15:30");
    expect(row[9]).toBe("Yes");
  });
  it("marks deleted users", () => {
    expect(userRow({ ...user, deletedAt: new Date() })[4]).toBe("DELETED");
  });
  it("masks IPs", () => {
    expect(maskIp("203.0.113.42")).toBe("203.0.113.x");
    expect(maskIp("::ffff:10.1.2.3")).toBe("10.1.2.x");
    expect(maskIp("2001:db8:85a3:0:0:8a2e:370:7334")).toBe("2001:db8:85a3:0:x");
    expect(maskIp("unknown")).toBe("masked");
    expect(loginRow({ id: "l", createdAt: new Date(), email: "a@b.c", role: null, success: false, ip: "1.2.3.4" })[5]).toBe("1.2.3.x");
  });
  it("blocks formula injection", () => {
    expect(safe("=HYPERLINK(\"x\")")).toBe("'=HYPERLINK(\"x\")");
    expect(safe("+91 98765")).toBe("'+91 98765");
    expect(safe(42)).toBe(42);
    expect(safe("Riya")).toBe("Riya");
  });
  it("booking and payment rows use rupees and match headers", () => {
    const b = bookingRow({
      code: "TX-1",
      status: "QUOTED",
      client: { user: { email: "c@x.in" } },
      creator: { handle: "mira" },
      serviceTitle: "Shoot",
      eventType: null,
      startAt: new Date(),
      city: "Mysuru",
      totalInPaise: 167700,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    expect(b).toHaveLength(TABS.Bookings.length);
    expect(b[8]).toBe(1677);
    const p = paymentRow({ booking: { code: "TX-1" }, provider: "MOCK", status: "CREATED", amountInPaise: 99, paidAt: null, refundedAt: null });
    expect(p).toHaveLength(TABS.Payments.length);
    expect(p[3]).toBe(0.99);
  });
});
