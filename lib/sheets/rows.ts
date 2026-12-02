// Pure row builders for the Google Sheets mirror. Never include passwords,
// hashes, reset tokens, ID documents, card data or full IP addresses.
import { formatInTimeZone } from "date-fns-tz";

export const TABS = {
  Users: [
    "User ID",
    "Name",
    "Email",
    "Role",
    "Status",
    "Phone",
    "City",
    "Signed up (IST)",
    "Last login (IST)",
    "Onboarding complete",
  ],
  Creators: [
    "User ID",
    "Handle",
    "Name",
    "Categories",
    "City",
    "Price from (₹)",
    "Rating",
    "Reviews",
    "Approval status",
    "ID verified",
    "Approved on",
  ],
  Bookings: [
    "Booking code",
    "Status",
    "Client email",
    "Creator handle",
    "Service",
    "Event type",
    "Event date & time (IST)",
    "City",
    "Total (₹)",
    "Created (IST)",
    "Updated (IST)",
  ],
  Payments: ["Booking code", "Provider", "Status", "Amount (₹)", "Paid at (IST)", "Refunded at"],
  "Login Activity": ["Login ID", "Time (IST)", "Email", "Role", "Success", "IP (last octet masked)"],
} as const;
export type Tab = keyof typeof TABS;
export type Cell = string | number;

export const istCell = (d: Date | null | undefined) =>
  d ? formatInTimeZone(d, "Asia/Kolkata", "yyyy-MM-dd HH:mm") : "";
export const rupees = (paise: number | null | undefined) => (paise == null ? "" : paise / 100);

/** 203.0.113.42 → 203.0.113.x; IPv6 keeps the first four groups. */
export function maskIp(ip: string | null | undefined) {
  if (!ip) return "";
  const v4 = ip.match(/^(?:::ffff:)?(\d+\.\d+\.\d+)\.\d+$/);
  if (v4) return v4[1] + ".x";
  if (ip.includes(":")) return ip.split(":").slice(0, 4).join(":") + ":x";
  return "masked";
}

/** Leading = + - @ would be run as a formula in Sheets; prefix with an apostrophe. */
export function safe(v: Cell): Cell {
  return typeof v === "string" && /^[=+\-@]/.test(v) ? "'" + v : v;
}

export function userRow(u: {
  id: string;
  name: string;
  email: string;
  role: string;
  status: string;
  phone: string | null;
  createdAt: Date;
  lastLoginAt: Date | null;
  onboardingCompletedAt: Date | null;
  deletedAt: Date | null;
  client?: { city: string | null } | null;
  creator?: { city: string } | null;
}): Cell[] {
  return [
    u.id,
    u.name,
    u.email,
    u.role,
    u.deletedAt ? "DELETED" : u.status,
    u.phone ?? "",
    u.client?.city ?? u.creator?.city ?? "",
    istCell(u.createdAt),
    istCell(u.lastLoginAt),
    u.onboardingCompletedAt ? "Yes" : "No",
  ];
}

export function creatorRow(c: {
  userId: string;
  handle: string;
  user: { name: string };
  categories: string[];
  city: string;
  priceFromPaise: number | null;
  ratingAvg: number;
  ratingCount: number;
  status: string;
  idVerifiedAt: Date | null;
  approvedAt: Date | null;
}): Cell[] {
  return [
    c.userId,
    c.handle,
    c.user.name,
    c.categories.join(", "),
    c.city,
    rupees(c.priceFromPaise),
    Number(c.ratingAvg.toFixed(2)),
    c.ratingCount,
    c.status,
    c.idVerifiedAt ? "Yes" : "No",
    istCell(c.approvedAt),
  ];
}

export function bookingRow(b: {
  code: string;
  status: string;
  client: { user: { email: string } };
  creator: { handle: string };
  serviceTitle: string;
  eventType: string | null;
  startAt: Date;
  city: string | null;
  totalInPaise: number;
  createdAt: Date;
  updatedAt: Date;
}): Cell[] {
  return [
    b.code,
    b.status,
    b.client.user.email,
    b.creator.handle,
    b.serviceTitle,
    b.eventType ?? "",
    istCell(b.startAt),
    b.city ?? "",
    rupees(b.totalInPaise),
    istCell(b.createdAt),
    istCell(b.updatedAt),
  ];
}

export function paymentRow(p: {
  booking: { code: string };
  provider: string;
  status: string;
  amountInPaise: number;
  paidAt: Date | null;
  refundedAt: Date | null;
}): Cell[] {
  return [p.booking.code, p.provider, p.status, rupees(p.amountInPaise), istCell(p.paidAt), istCell(p.refundedAt)];
}

export function loginRow(a: {
  id: string;
  createdAt: Date;
  email: string;
  role: string | null;
  success: boolean;
  ip: string;
}): Cell[] {
  return [a.id, istCell(a.createdAt), a.email, a.role ?? "", a.success ? "Yes" : "No", maskIp(a.ip)];
}
