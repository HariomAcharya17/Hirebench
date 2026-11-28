import "server-only";
import { sql } from "drizzle-orm";
import { headers } from "next/headers";
import { db, schema } from "@/db";

export class RateLimitError extends Error {
  constructor(public retryAfterSec: number) {
    super(`Too many attempts. Try again in ${retryAfterSec < 90 ? `${retryAfterSec} seconds` : `${Math.ceil(retryAfterSec / 60)} minutes`}.`);
  }
}

/**
 * Fixed-window counter stored in the database, so limits hold across
 * restarts and across server instances that share the database.
 */
export async function rateLimit(key: string, limit: number, windowSec: number) {
  const now = Date.now();
  const windowStart = now - (now % (windowSec * 1000));
  const rows = await db
    .insert(schema.rateLimits)
    .values({ key, windowStart, count: 1 })
    .onConflictDoUpdate({
      target: schema.rateLimits.key,
      set: {
        count: sql`CASE WHEN ${schema.rateLimits.windowStart} = ${windowStart} THEN ${schema.rateLimits.count} + 1 ELSE 1 END`,
        windowStart,
      },
    })
    .returning({ count: schema.rateLimits.count });
  if ((rows[0]?.count ?? 1) > limit) {
    throw new RateLimitError(Math.max(1, Math.ceil((windowStart + windowSec * 1000 - now) / 1000)));
  }
}

export async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "local";
}
