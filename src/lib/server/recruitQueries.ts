import "server-only";
import { and, desc, eq, ilike, inArray, or, sql, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import { STAGES, type Stage } from "@/db/schema";

export interface CandidateFilters {
  q?: string;
  stage?: string;
  job?: string;
  sort?: string;
  flagged?: boolean;
}

export async function listCandidates(f: CandidateFilters, limit = 200) {
  const where: SQL[] = [];
  if (f.stage === "active") where.push(inArray(schema.applications.stage, ["screening", "interview", "coding", "review", "hr", "offer"]));
  else if (f.stage && (STAGES as readonly string[]).includes(f.stage)) where.push(eq(schema.applications.stage, f.stage as Stage));
  if (f.job) where.push(eq(schema.applications.jobId, f.job));
  if (f.flagged) where.push(sql`jsonb_array_length(${schema.applications.flags}) > 0`);
  if (f.q) {
    const q = `%${f.q.slice(0, 80).replace(/[%_]/g, "")}%`;
    where.push(or(ilike(schema.users.name, q), ilike(schema.users.email, q))!);
  }
  const order =
    f.sort === "score"
      ? [sql`${schema.applications.overallScore} desc nulls last`]
      : f.sort === "oldest"
        ? [schema.applications.createdAt]
        : [desc(schema.applications.updatedAt)];
  return db
    .select({
      id: schema.applications.id,
      stage: schema.applications.stage,
      screenScore: schema.applications.screenScore,
      interviewScore: schema.applications.interviewScore,
      codingScore: schema.applications.codingScore,
      overallScore: schema.applications.overallScore,
      flags: schema.applications.flags,
      updatedAt: schema.applications.updatedAt,
      createdAt: schema.applications.createdAt,
      name: schema.users.name,
      email: schema.users.email,
      jobId: schema.jobs.id,
      jobTitle: schema.jobs.title,
      company: schema.jobs.company,
    })
    .from(schema.applications)
    .innerJoin(schema.users, eq(schema.users.id, schema.applications.userId))
    .innerJoin(schema.jobs, eq(schema.jobs.id, schema.applications.jobId))
    .where(where.length ? and(...where) : undefined)
    .orderBy(...order)
    .limit(limit);
}
export type CandidateRow = Awaited<ReturnType<typeof listCandidates>>[number];

export async function stageCounts(jobId?: string) {
  const rows = await db
    .select({ stage: schema.applications.stage, n: sql<number>`count(*)::int` })
    .from(schema.applications)
    .where(jobId ? eq(schema.applications.jobId, jobId) : undefined)
    .groupBy(schema.applications.stage);
  return Object.fromEntries(rows.map((r) => [r.stage, r.n])) as Partial<Record<Stage, number>>;
}

export async function jobsWithCounts() {
  return db
    .select({
      job: schema.jobs,
      applicants: sql<number>`(select count(*)::int from ${schema.applications} a where a.job_id = ${schema.jobs.id})`,
      inReview: sql<number>`(select count(*)::int from ${schema.applications} a where a.job_id = ${schema.jobs.id} and a.stage = 'review')`,
    })
    .from(schema.jobs)
    .orderBy(desc(schema.jobs.createdAt));
}

export async function recentActivity(limit = 12) {
  return db
    .select({ id: schema.events.id, message: schema.events.message, createdAt: schema.events.createdAt, applicationId: schema.events.applicationId, name: schema.users.name, type: schema.events.type })
    .from(schema.events)
    .innerJoin(schema.applications, eq(schema.applications.id, schema.events.applicationId))
    .innerJoin(schema.users, eq(schema.users.id, schema.applications.userId))
    .where(eq(schema.events.visibility, "internal"))
    .orderBy(desc(schema.events.createdAt))
    .limit(limit);
}
