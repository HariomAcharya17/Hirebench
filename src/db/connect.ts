// Opens the database. Shared by the app and by scripts/setup.ts, so it has no
// Next.js-only imports.
//
// - DATABASE_URL=postgres://... (for example Supabase): a normal Postgres connection.
// - Otherwise: PGlite, an embedded Postgres stored in ./data/pglite. Nothing to install.
import { mkdirSync } from "node:fs";
import type { PgliteDatabase } from "drizzle-orm/pglite";
import * as schema from "./schema";

// Both drivers expose the same query API; one type keeps call sites simple.
export type DB = PgliteDatabase<typeof schema>;

export async function connect(): Promise<{ db: DB; close: () => Promise<void> }> {
  const url = process.env.DATABASE_URL?.trim();
  if (url && /^postgres(ql)?:\/\//.test(url)) {
    const { default: postgres } = await import("postgres");
    const { drizzle } = await import("drizzle-orm/postgres-js");
    // prepare: false keeps it compatible with Supabase's transaction pooler (port 6543).
    const client = postgres(url, { prepare: false, max: Number(process.env.DATABASE_POOL_SIZE || 5) });
    return { db: drizzle(client, { schema }) as unknown as DB, close: () => client.end() };
  }
  const dir = process.env.PGLITE_DIR || "./data/pglite";
  mkdirSync(dir, { recursive: true });
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const client = new PGlite(dir);
  return { db: drizzle(client, { schema }), close: () => client.close() };
}

