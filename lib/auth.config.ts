import type { NextAuthConfig } from "next-auth";
import { SESSION_MS, sessionLength } from "./auth-rules";

/** Cookie set at login without "Remember me"; it dies with the browser. */
export const BROWSER_SESSION_COOKIE = "tagx_bs";

export const authConfig = {
  trustHost: true,
  // The cookie may live 30 days; each token carries its own shorter expiry.
  session: { strategy: "jwt", maxAge: SESSION_MS.REMEMBER / 1000 },
  pages: { signIn: "/login" },
  providers: [],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.sub = user.id;
        token.email = user.email;
        token.role = user.role;
        token.status = user.status;
        token.version = user.version;
        token.remember = !!user.remember;
        token.expiresAt = Date.now() + sessionLength(user.role, !!user.remember);
      }
      if (typeof token.expiresAt === "number" && Date.now() > token.expiresAt)
        return null;
      return token;
    },
    session({ session, token }) {
      if (
        token.sub &&
        (token.role === "ADMIN" ||
          token.role === "CREATOR" ||
          token.role === "CLIENT") &&
        (token.status === "ACTIVE" || token.status === "SUSPENDED")
      ) {
        session.user.id = token.sub;
        session.user.role = token.role;
        session.user.status = token.status;
        session.user.version = Number(token.version ?? 0);
        session.user.remember = !!token.remember;
      }
      return session;
    },
  },
} satisfies NextAuthConfig;
