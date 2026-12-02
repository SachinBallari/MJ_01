// Admin allowlist helpers. Pure functions only (no DB, no env validation) so
// middleware, scripts and unit tests can all use them.
export const DEFAULT_ADMIN_EMAILS = [
  "sachinballari061@gmail.com",
  "ameyagkulkarni@gmail.com",
  "ayushh270@gmail.com",
  "sumitsankoji2@gmail.com",
];

export const normEmail = (email: string) => email.trim().toLowerCase();

export function parseAdminEmails(raw: string | undefined | null) {
  const list = (raw ?? "")
    .split(",")
    .map(normEmail)
    .filter(Boolean);
  return [...new Set(list)];
}

export function isAllowlisted(email: string | null | undefined, list: string[]) {
  return !!email && list.includes(normEmail(email));
}

/** Admin access needs both the ADMIN role and an allowlisted email. */
export function isAdminAccess(
  user: { role: string; email: string } | null | undefined,
  list: string[],
) {
  return !!user && user.role === "ADMIN" && isAllowlisted(user.email, list);
}

type ExistingUser = {
  id: string;
  email: string;
  role: string;
  passwordChangedAt: Date | null;
};

export type AdminSyncPlan = {
  create: string[];
  promote: { id: string; email: string; from: string }[];
  refresh: { id: string; email: string }[];
  keepPassword: { id: string; email: string }[];
  demote: { id: string; email: string }[];
};

/**
 * Decide what admins:sync must do. Allowlisted emails become (or stay) ADMIN;
 * a password an admin changed themselves is never overwritten; every other
 * ADMIN is demoted to CLIENT.
 */
export function planAdminSync(
  allowlist: string[],
  existing: ExistingUser[],
): AdminSyncPlan {
  const byEmail = new Map(existing.map((u) => [normEmail(u.email), u]));
  const plan: AdminSyncPlan = {
    create: [],
    promote: [],
    refresh: [],
    keepPassword: [],
    demote: [],
  };
  for (const email of allowlist) {
    const u = byEmail.get(email);
    if (!u) plan.create.push(email);
    else if (u.role !== "ADMIN")
      plan.promote.push({ id: u.id, email, from: u.role });
    else if (u.passwordChangedAt) plan.keepPassword.push({ id: u.id, email });
    else plan.refresh.push({ id: u.id, email });
  }
  for (const u of existing)
    if (u.role === "ADMIN" && !allowlist.includes(normEmail(u.email)))
      plan.demote.push({ id: u.id, email: u.email });
  return plan;
}
