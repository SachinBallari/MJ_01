import type { DefaultSession } from "next-auth";
import type { Role, UserStatus } from "@prisma/client";
declare module "next-auth" {
  interface Session {
    user: DefaultSession["user"] & {
      id: string;
      role: Role;
      status: UserStatus;
      version: number;
      remember: boolean;
    };
  }
  interface User {
    role: Role;
    status: UserStatus;
    version: number;
    remember?: boolean;
  }
}
declare module "next-auth/jwt" {
  interface JWT {
    role?: Role;
    status?: UserStatus;
    version?: number;
    remember?: boolean;
    expiresAt?: number;
  }
}
