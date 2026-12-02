import { describe, expect, it } from "vitest";
import {
  DEFAULT_ADMIN_EMAILS,
  isAdminAccess,
  isAllowlisted,
  parseAdminEmails,
  planAdminSync,
} from "@/lib/admins";
import {
  lockedUntil,
  loginDestination,
  roleMayOpen,
  sessionLength,
  SESSION_MS,
} from "@/lib/auth-rules";
import { passwordSchema, passwordStrength } from "@/lib/validation/password";
import { hashResetToken, newResetToken, resetTokenUsable, RESET_TTL_MS } from "@/lib/reset";

describe("admin allowlist", () => {
  const list = parseAdminEmails(" Sachinballari061@Gmail.com ,ayushh270@gmail.com,,ayushh270@gmail.com");
  it("normalises case, whitespace and duplicates", () => {
    expect(list).toEqual(["sachinballari061@gmail.com", "ayushh270@gmail.com"]);
  });
  it("matches case-insensitively", () => {
    expect(isAllowlisted("  AYUSHH270@gmail.com ", list)).toBe(true);
    expect(isAllowlisted("someone@gmail.com", list)).toBe(false);
  });
  it("needs both the ADMIN role and the allowlist", () => {
    expect(isAdminAccess({ role: "ADMIN", email: "ayushh270@gmail.com" }, list)).toBe(true);
    expect(isAdminAccess({ role: "CLIENT", email: "ayushh270@gmail.com" }, list)).toBe(false);
    expect(isAdminAccess({ role: "ADMIN", email: "old@admin.app" }, list)).toBe(false);
  });
  it("ships the four project admins by default", () => {
    expect(DEFAULT_ADMIN_EMAILS).toHaveLength(4);
  });
});

describe("admins:sync plan", () => {
  const allow = ["a@x.com", "b@x.com", "c@x.com", "d@x.com"];
  const plan = planAdminSync(allow, [
    { id: "1", email: "a@x.com", role: "CLIENT", passwordChangedAt: null },
    { id: "2", email: "b@x.com", role: "ADMIN", passwordChangedAt: null },
    { id: "3", email: "c@x.com", role: "ADMIN", passwordChangedAt: new Date() },
    { id: "4", email: "old@x.com", role: "ADMIN", passwordChangedAt: null },
  ]);
  it("creates missing admins", () => expect(plan.create).toEqual(["d@x.com"]));
  it("converts clients and creators", () =>
    expect(plan.promote).toEqual([{ id: "1", email: "a@x.com", from: "CLIENT" }]));
  it("refreshes untouched seed passwords", () =>
    expect(plan.refresh.map((r) => r.id)).toEqual(["2"]));
  it("never overwrites a changed password", () =>
    expect(plan.keepPassword.map((r) => r.id)).toEqual(["3"]));
  it("demotes admins not on the list", () =>
    expect(plan.demote.map((r) => r.email)).toEqual(["old@x.com"]));
  it("is idempotent once applied", () => {
    const again = planAdminSync(
      allow,
      allow.map((email, i) => ({ id: String(i), email, role: "ADMIN", passwordChangedAt: null })),
    );
    expect(again.create.length + again.promote.length + again.demote.length).toBe(0);
  });
});

describe("login lockout", () => {
  const now = new Date("2026-12-02T10:00:00Z");
  const ago = (min: number) => new Date(+now - min * 60000);
  it("allows four failures", () => {
    expect(lockedUntil([ago(1), ago(2), ago(3), ago(4)], now)).toBeNull();
  });
  it("locks for 15 minutes after five failures in 15 minutes", () => {
    const until = lockedUntil([ago(1), ago(2), ago(3), ago(4), ago(5)], now);
    expect(until?.toISOString()).toBe(new Date(+ago(1) + 15 * 60000).toISOString());
  });
  it("does not lock when failures are spread out", () => {
    expect(lockedUntil([ago(1), ago(5), ago(10), ago(15), ago(20)], now)).toBeNull();
  });
  it("unlocks after the lock period", () => {
    expect(lockedUntil([ago(16), ago(17), ago(18), ago(19), ago(20)], now)).toBeNull();
  });
});

describe("role redirects", () => {
  it("sends each role home", () => {
    expect(loginDestination("ADMIN", false)).toBe("/admin");
    expect(loginDestination("CREATOR", true)).toBe("/creator");
    expect(loginDestination("CLIENT", true)).toBe("/client");
  });
  it("sends unfinished accounts to onboarding", () => {
    expect(loginDestination("CREATOR", false, "/creators")).toBe("/onboarding/creator");
    expect(loginDestination("CLIENT", false)).toBe("/onboarding/client");
  });
  it("honours an allowed callbackUrl", () => {
    expect(loginDestination("CLIENT", true, "/book/mira-kapoor?service=x")).toBe(
      "/book/mira-kapoor?service=x",
    );
    expect(loginDestination("ADMIN", true, "/admin/users")).toBe("/admin/users");
  });
  it("ignores a callbackUrl the role may not open", () => {
    expect(loginDestination("CREATOR", true, "/book/x")).toBe("/creator");
    expect(loginDestination("CLIENT", true, "/admin")).toBe("/client");
    expect(loginDestination("CLIENT", true, "//evil.example")).toBe("/client");
    expect(loginDestination("CLIENT", true, "/login")).toBe("/client");
  });
  it("keeps public pages open to everyone", () => {
    expect(roleMayOpen("CREATOR", "/find/results?x=1")).toBe(true);
    expect(roleMayOpen("ADMIN", "/creators/mira")).toBe(true);
  });
  it("uses 8 h for admins and remember-me for others", () => {
    expect(sessionLength("ADMIN", true)).toBe(SESSION_MS.ADMIN);
    expect(sessionLength("CLIENT", true)).toBe(SESSION_MS.REMEMBER);
    expect(sessionLength("CREATOR", false)).toBe(SESSION_MS.BROWSER);
  });
});

describe("password rules", () => {
  it("needs 8 characters, a letter and a number", () => {
    expect(passwordSchema.safeParse("short1").success).toBe(false);
    expect(passwordSchema.safeParse("allletters").success).toBe(false);
    expect(passwordSchema.safeParse("12345678").success).toBe(false);
    expect(passwordSchema.safeParse("letters12").success).toBe(true);
  });
  it("scores strength 0–4", () => {
    expect(passwordStrength("")).toBe(0);
    expect(passwordStrength("abc")).toBe(1);
    expect(passwordStrength("letters12")).toBe(3);
    expect(passwordStrength("letters12!")).toBe(4);
  });
});

describe("reset tokens", () => {
  it("stores only a hash and expires in 30 minutes", () => {
    const now = new Date("2026-12-02T10:00:00Z");
    const t = newResetToken(now);
    expect(t.tokenHash).toBe(hashResetToken(t.token));
    expect(t.tokenHash).not.toContain(t.token);
    expect(+t.expiresAt - +now).toBe(RESET_TTL_MS);
  });
  it("is single-use and time-limited", () => {
    const now = new Date("2026-12-02T10:00:00Z");
    const expiresAt = new Date(+now + 60000);
    expect(resetTokenUsable({ expiresAt, usedAt: null }, now)).toBe(true);
    expect(resetTokenUsable({ expiresAt, usedAt: now }, now)).toBe(false);
    expect(resetTokenUsable({ expiresAt, usedAt: null }, new Date(+now + 120000))).toBe(false);
    expect(resetTokenUsable(null, now)).toBe(false);
  });
});
