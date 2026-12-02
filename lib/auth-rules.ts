// Pure auth decisions, unit-tested in tests/unit/auth.test.ts.
import type { Role } from "./identity";

export const LOGIN_WINDOW_MS = 15 * 60 * 1000;
export const LOGIN_MAX_FAILURES = 5;
export const LOCK_MS = 15 * 60 * 1000;

export const SESSION_MS = {
  ADMIN: 8 * 3600 * 1000,
  REMEMBER: 30 * 24 * 3600 * 1000,
  BROWSER: 12 * 3600 * 1000,
};

export const GENERIC_LOGIN_ERROR = "Email or password is incorrect";

/**
 * Failures are recent failed attempts for one IP + email, newest first.
 * Five failures within 15 minutes lock the pair for 15 minutes after the fifth.
 */
export function lockedUntil(failures: Date[], now = new Date()): Date | null {
  const sorted = [...failures].sort((a, b) => +b - +a);
  for (let i = 0; i + LOGIN_MAX_FAILURES - 1 < sorted.length; i++) {
    const newest = sorted[i],
      fifth = sorted[i + LOGIN_MAX_FAILURES - 1];
    if (+newest - +fifth <= LOGIN_WINDOW_MS) {
      const until = new Date(+newest + LOCK_MS);
      return until > now ? until : null;
    }
  }
  return null;
}

export function sessionLength(role: Role, remember: boolean) {
  return role === "ADMIN"
    ? SESSION_MS.ADMIN
    : remember
      ? SESSION_MS.REMEMBER
      : SESSION_MS.BROWSER;
}

const roleAreas: Record<Role, RegExp> = {
  ADMIN: /^\/admin(?:\/|$)/,
  CREATOR: /^\/(creator|onboarding\/creator)(?:\/|$|\?)/,
  CLIENT: /^\/(client|book|checkout|onboarding\/client)(?:\/|$|\?)/,
};
const authPages = /^\/(login|signup|forgot-password|reset-password|admin\/login)(?:\/|$|\?)/;

/** Whether a role may open a local path (public paths are open to all). */
export function roleMayOpen(role: Role, path: string) {
  if (authPages.test(path)) return false;
  for (const [r, re] of Object.entries(roleAreas))
    if (re.test(path)) return r === role;
  return true;
}

/** Where to send a user after login. */
export function loginDestination(
  role: Role,
  onboarded: boolean,
  callbackUrl?: string,
) {
  const homePath =
    role === "ADMIN"
      ? "/admin"
      : onboarded
        ? "/" + role.toLowerCase()
        : "/onboarding/" + role.toLowerCase();
  if (role !== "ADMIN" && !onboarded) return homePath;
  if (
    callbackUrl &&
    /^\/(?!\/)/.test(callbackUrl) &&
    !/[\\\r\n]/.test(callbackUrl) &&
    roleMayOpen(role, callbackUrl)
  )
    return callbackUrl;
  return homePath;
}
