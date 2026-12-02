import { PrismaClient } from "@prisma/client";
const context = globalThis as unknown as { tagxDB?: PrismaClient };
export const db = context.tagxDB ?? new PrismaClient();
if (process.env.NODE_ENV !== "production") context.tagxDB = db;
