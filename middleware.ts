import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig, BROWSER_SESSION_COOKIE } from "./lib/auth.config";
import { DEFAULT_ADMIN_EMAILS, isAllowlisted, parseAdminEmails } from "./lib/admins";

const admins = parseAdminEmails(
  process.env.ADMIN_EMAILS || DEFAULT_ADMIN_EMAILS.join(","),
);

// First guard only. Every page, server action and API route also calls
// requireRole(), which re-reads the user from the database.
export default NextAuth(authConfig).auth((req) => {
  const path = req.nextUrl.pathname;
  if (path === "/admin/login") return;
  const role = path.startsWith("/admin")
    ? "ADMIN"
    : path.startsWith("/creator") || path.startsWith("/onboarding/creator")
      ? "CREATOR"
      : "CLIENT";
  let u = req.auth?.user;
  if (u && !u.remember && !req.cookies.has(BROWSER_SESSION_COOKIE)) u = undefined;
  if (u?.role === "ADMIN" && !isAllowlisted(u.email, admins)) u = undefined;
  if (!u || u.role !== role) {
    const url = new URL(
      role === "ADMIN" && !u
        ? "/admin/login"
        : u
          ? u.role === "ADMIN"
            ? "/admin"
            : "/" + u.role.toLowerCase()
          : "/login",
      req.url,
    );
    if (!u) url.searchParams.set("callbackUrl", path + req.nextUrl.search);
    return NextResponse.redirect(url);
  }
  if (u.status === "SUSPENDED")
    return NextResponse.redirect(new URL("/suspended", req.url));
});
export const config = {
  runtime: "nodejs",
  matcher: [
    "/admin/:path*",
    "/creator/:path*",
    "/client/:path*",
    "/onboarding/:path*",
    "/book/:path*",
    "/checkout/:path*",
  ],
};
