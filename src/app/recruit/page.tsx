import { AlertTriangle, ArrowRight, Briefcase, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ScoreChip } from "@/components/ScoreChip";
import { Avatar, Badge, ButtonLink, Card, Empty, PageHeader, SectionTitle, Stat } from "@/components/ui";
import { requireStaff } from "@/lib/server/auth";
import { aiConfigured } from "@/lib/server/ai";
import { jobsWithCounts, listCandidates, recentActivity, stageCounts } from "@/lib/server/recruitQueries";
import { PIPELINE, STAGE_INFO } from "@/lib/stages";
import { timeAgo } from "@/lib/text";

export const metadata: Metadata = { title: "Recruiter console" };

export default async function Overview() {
  const user = await requireStaff();
  const [counts, review, activity, jobs] = await Promise.all([stageCounts(), listCandidates({ stage: "review", sort: "score" }, 8), recentActivity(), jobsWithCounts()]);
  const total = Object.values(counts).reduce((a, b) => a + (b ?? 0), 0);
  const active = PIPELINE.reduce((a, s) => a + (counts[s] ?? 0), 0);
  const openJobs = jobs.filter((j) => j.job.status === "open").length;
  const max = Math.max(1, ...PIPELINE.map((s) => counts[s] ?? 0));

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-8">
      <PageHeader
        eyebrow={`Welcome back, ${user.name.split(" ")[0]}`}
        title="Overview"
        actions={<ButtonLink href="/recruit/jobs/new" variant="primary" icon={<Plus />}>New job</ButtonLink>}
      />

      {!aiConfigured() && (
        <Card className="flex items-start gap-3 border-warn/30 bg-warn-soft/50 p-4 text-[13.5px]">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warn" />
          <div>
            <div className="font-medium">AI is switched off</div>
            <p className="text-muted">Screening uses skill matching only, and interviews use the standard question bank, so you score answers yourself. Add a free <code className="font-mono">GROQ_API_KEY</code> to turn AI on.</p>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Open jobs" value={openJobs} hint={`${jobs.length} total`} />
        <Stat label="Active candidates" value={active} hint={`${total} applications all time`} />
        <Stat label="Waiting for review" value={counts.review ?? 0} tone={(counts.review ?? 0) > 0 ? "warn" : undefined} hint="Need a decision" />
        <Stat label="Hired" value={counts.hired ?? 0} tone="good" hint={`${counts.offer ?? 0} with an offer`} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <section>
          <SectionTitle action={<Link href="/recruit/candidates?stage=review&sort=score" className="text-[13px] text-accent hover:underline">See all</Link>}>Needs your decision</SectionTitle>
          <Card className="divide-y divide-border">
            {review.length === 0 ? (
              <Empty title="All caught up">Candidates who finish every step, or who need a person to look at them, appear here.</Empty>
            ) : (
              review.map((c) => (
                <Link key={c.id} href={`/recruit/candidates/${c.id}`} className="flex items-center gap-3 px-4 py-3 transition hover:bg-surface-2">
                  <Avatar name={c.name} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[14px] font-medium">{c.name}</div>
                    <div className="truncate text-[12.5px] text-muted">{c.jobTitle}</div>
                  </div>
                  {c.flags.length > 0 && <Badge tone="warn"><AlertTriangle className="size-3" />{c.flags.length}</Badge>}
                  <ScoreChip value={c.overallScore} />
                  <ArrowRight className="size-4 text-faint" />
                </Link>
              ))
            )}
          </Card>
        </section>

        <section>
          <SectionTitle>Pipeline</SectionTitle>
          <Card className="space-y-3 p-5">
            {PIPELINE.map((s) => (
              <Link key={s} href={`/recruit/candidates?stage=${s}`} className="group block">
                <div className="flex justify-between text-[13px]">
                  <span className="text-muted group-hover:text-text">{STAGE_INFO[s].label}</span>
                  <span className="font-medium tabular-nums">{counts[s] ?? 0}</span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-3">
                  <div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${((counts[s] ?? 0) / max) * 100}%` }} />
                </div>
              </Link>
            ))}
            <div className="flex gap-4 border-t border-border pt-3 text-[12.5px] text-muted">
              <span>Hired {counts.hired ?? 0}</span>
              <span>Not selected {counts.rejected ?? 0}</span>
              <span>Withdrawn {counts.withdrawn ?? 0}</span>
            </div>
          </Card>
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <section>
          <SectionTitle action={<Link href="/recruit/jobs" className="text-[13px] text-accent hover:underline">Manage jobs</Link>}>Jobs</SectionTitle>
          <Card className="divide-y divide-border">
            {jobs.length === 0 ? (
              <Empty icon={<Briefcase />} title="No jobs yet" action={<ButtonLink href="/recruit/jobs/new" variant="primary">Create a job</ButtonLink>} />
            ) : (
              jobs.slice(0, 6).map(({ job, applicants, inReview }) => (
                <Link key={job.id} href={`/recruit/candidates?job=${job.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-surface-2">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[14px] font-medium">{job.title}</div>
                    <div className="text-[12.5px] text-muted">{job.company} · {applicants} applicants{inReview ? ` · ${inReview} to review` : ""}</div>
                  </div>
                  <Badge tone={job.status === "open" ? "good" : job.status === "draft" ? "neutral" : "warn"}>{job.status}</Badge>
                </Link>
              ))
            )}
          </Card>
        </section>
        <section>
          <SectionTitle>Recent activity</SectionTitle>
          <Card className="p-4">
            {activity.length === 0 ? (
              <p className="py-6 text-center text-[13px] text-muted">Activity will show up here.</p>
            ) : (
              <ol className="space-y-3">
                {activity.map((a) => (
                  <li key={a.id} className="text-[13px]">
                    <Link href={`/recruit/candidates/${a.applicationId}`} className="font-medium hover:text-accent">{a.name}</Link>
                    <span className="text-muted"> · {a.message}</span>
                    <div className="text-[11.5px] text-faint">{timeAgo(a.createdAt)}</div>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </section>
      </div>
    </div>
  );
}
