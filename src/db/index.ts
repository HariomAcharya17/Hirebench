import "server-only";
import { connect, type DB } from "./connect";
import * as schema from "./schema";

// One connection per server process, reused across hot reloads in development.
const g = globalThis as unknown as { __hbDb?: Promise<Awaited<ReturnType<typeof connect>>> };
const ready = (g.__hbDb ??= connect());
const conn = await ready;

export const db: DB = conn.db;
export { schema };

/** True when an insert hit a unique constraint (Postgres error 23505). */
export function isUniqueViolation(e: unknown): boolean {
  const err = e as { code?: string; cause?: { code?: string } } | null;
  return err?.code === "23505" || err?.cause?.code === "23505" || /duplicate key|unique constraint/i.test(String(e));
}
