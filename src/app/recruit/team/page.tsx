import { desc, sql } from "drizzle-orm";
import type { Metadata } from "next";
import { Card, PageHeader } from "@/components/ui";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/server/auth";
import { TeamTable } from "./TeamTable";

export const metadata: Metadata = { title: "Team & users" };

export default async function Team() {
  const me = await requireAdmin();
  const users = await db
    .select({
      id: schema.users.id,
      name: schema.users.name,
      email: schema.users.email,
      role: schema.users.role,
      createdAt: schema.users.createdAt,
      applications: sql<number>`(select count(*)::int from ${schema.applications} a where a.user_id = ${schema.users.id})`,
    })
    .from(schema.users)
    .orderBy(sql`case ${schema.users.role} when 'admin' then 0 when 'recruiter' then 1 else 2 end`, desc(schema.users.createdAt))
    .limit(500);
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-8">
      <PageHeader title="Team & users" description="Add recruiters, change roles and remove accounts. Role changes sign the person out so they take effect immediately." />
      <Card className="overflow-hidden">
        <TeamTable users={users.map((u) => ({ ...u, createdAt: u.createdAt.toISOString() }))} meId={me.id} />
      </Card>
    </div>
  );
}
