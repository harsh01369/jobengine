import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export async function withRetry<T>(
  fn: () => Promise<T>,
  maxRetries = 3,
  delayMs = 1000,
): Promise<T> {
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isConnectionError =
        msg.includes("connection") ||
        msg.includes("ECONNRESET") ||
        msg.includes("ETIMEDOUT") ||
        msg.includes("P1017") ||
        // SQLite lock contention: entirely normal under concurrent access
        // (e.g. `npm run dev` in one terminal, `npm run discover` in
        // another, both against the same dev.db), but none of the checks
        // above ever match it, so this was never actually retried.
        msg.includes("database is locked") ||
        msg.includes("SQLITE_BUSY") ||
        msg.includes("P2034");

      if (!isConnectionError || attempt === maxRetries) throw err;

      console.warn(`DB retry ${attempt}/${maxRetries} after connection error`);
      await new Promise((r) => setTimeout(r, delayMs * attempt));
    }
  }

  throw lastError;
}