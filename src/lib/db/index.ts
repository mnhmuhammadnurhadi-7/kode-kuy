import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as typeof globalThis & {
  kodekuyPrisma?: PrismaClient;
};

export function getDatabase() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is required to connect to MySQL.");
  }

  return globalForPrisma.kodekuyPrisma ??= new PrismaClient();
}
