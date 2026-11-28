import "server-only";
import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Job } from "@/db/schema";

export interface JobFilters {
  q?: string;
  mode?: string;
  level?: string;
}

export async function listOpenJobs(f: JobFilters = {}, limit = 60) {
  const where = [eq(schema.jobs.status, "open")];
  if (f.q) {
    const q = `%${f.q.slice(0, 80).replace(/[%_]/g, "")}%`;
    where.push(or(ilike(schema.jobs.title, q), ilike(schema.jobs.company, q), ilike(schema.jobs.location, q), sql`${schema.jobs.skills}::text ilike ${q}`)!);
  }
  if (f.mode && (schema.WORK_MODES as readonly string[]).includes(f.mode)) where.push(eq(schema.jobs.workMode, f.mode as Job["workMode"]));
  if (f.level && (schema.LEVELS as readonly string[]).includes(f.level)) where.push(eq(schema.jobs.level, f.level as Job["level"]));
  return db.select().from(schema.jobs).where(and(...where)).orderBy(desc(schema.jobs.createdAt)).limit(limit);
}

export async function countOpenJobs() {
  const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.jobs).where(eq(schema.jobs.status, "open"));
  return r?.n ?? 0;
}

export async function getJobBySlug(slug: string) {
  return db.query.jobs.findFirst({ where: eq(schema.jobs.slug, slug) });
}
