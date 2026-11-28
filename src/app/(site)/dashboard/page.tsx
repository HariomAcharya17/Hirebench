import { desc, eq } from "drizzle-orm";
import { ArrowRight, Briefcase, Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CompanyMark } from "@/components/JobCard";
import { StageStepper } from "@/components/StageStepper";
import { Badge, ButtonLink, Card, Empty, PageHeader } from "@/components/ui";
import { db, schema } from "@/db";
import { isStaff, requireUser } from "@/lib/server/auth";
import { STAGE_INFO } from "@/lib/stages";
import { timeAgo } from "@/lib/text";

export const metadata: Metadata = { title: "My applications" };

const NEXT: Partial<Record<string, string>> = { interview: "Start your interview", coding: "Start the coding round" };

export default async function Dashboard() {
  const user = await requireUser("/dashboard");
  if (isStaff(user)) redirect("/recruit");
  const rows = await db
    .select({ app: schema.applications, job: schema.jobs })
    .from(schema.applications)
    .innerJoin(schema.jobs, eq(schema.jobs.id, schema.applications.jobId))
    .where(eq(schema.applications.userId, user.id))
    .orderBy(desc(schema.applications.updatedAt));

  const actionNeeded = rows.filter((r) => NEXT[r.app.stage]);

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <PageHeader
        eyebrow={`Hi ${user.name.split(" ")[0]}`}
        title="My applications"
        description={actionNeeded.length ? `You have ${actionNeeded.length} ${actionNeeded.length === 1 ? "step" : "steps"} waiting for you.` : "Track every application and what happens next."}
        actions={<ButtonLink href="/jobs" icon={<Search />}>Find roles</ButtonLink>}
      />
      {rows.length === 0 ? (
        <Card className="mt-8">
          <Empty icon={<Briefcase />} title="No applications yet" action={<ButtonLink href="/jobs" variant="primary">Browse open roles</ButtonLink>}>
            When you apply, you&apos;ll follow each step here: screening, interview, coding round and the team&apos;s decision.
          </Empty>
        </Card>
      ) : (
        <div className="mt-8 space-y-3">
          {rows.map(({ app, job }) => {
            const info = STAGE_INFO[app.stage];
            const next = NEXT[app.stage];
            return (
              <Card key={app.id} className="group p-5 transition hover:border-border-strong">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                  <Link href={`/applications/${app.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                    <CompanyMark name={job.company} />
                    <div className="min-w-0">
                      <div className="truncate font-semibold group-hover:text-accent">{job.title}</div>
                      <div className="truncate text-[13px] text-muted">{job.company} · updated {timeAgo(app.updatedAt)}</div>
                    </div>
                  </Link>
                  <div className="flex items-center gap-2">
                    <Badge tone={info.tone} dot>{info.label}</Badge>
                    {next ? (
                      <ButtonLink href={`/applications/${app.id}`} variant="primary" size="sm" icon={<ArrowRight />} className="flex-row-reverse">{next}</ButtonLink>
                    ) : (
                      <ButtonLink href={`/applications/${app.id}`} variant="ghost" size="sm">Details</ButtonLink>
                    )}
                  </div>
                </div>
                <div className="mt-4">
                  <StageStepper stage={app.stage} hasCoding={job.codingProblems.length > 0} compact />
                  <p className="mt-2 text-[12.5px] text-muted">{info.candidate}</p>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
