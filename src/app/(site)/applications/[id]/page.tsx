import { and, asc, eq } from "drizzle-orm";
import { ArrowLeft, ArrowRight, CalendarClock, CheckCircle2, CircleDashed, Code2, Mic, PartyPopper, Quote, Sparkles } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CompanyMark } from "@/components/JobCard";
import { StageStepper } from "@/components/StageStepper";
import { Badge, ButtonLink, Callout, Card, SectionTitle } from "@/components/ui";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/server/auth";
import { STAGE_INFO } from "@/lib/stages";
import { formatDateTime, isUuid, timeAgo } from "@/lib/text";
import { WithdrawButton } from "./WithdrawButton";

export const metadata: Metadata = { title: "Application" };

export default async function ApplicationPage({ params, searchParams }: PageProps<"/applications/[id]">) {
  const { id } = await params;
  const isNew = (await searchParams).new === "1";
  const user = await requireUser(`/applications/${id}`);
  if (!isUuid(id)) notFound();
  // Ownership is part of the query: another user's id simply isn't found.
  const app = await db.query.applications.findFirst({ where: and(eq(schema.applications.id, id), eq(schema.applications.userId, user.id)) });
  if (!app) notFound();
  const [job, interview, coding, events] = await Promise.all([
    db.query.jobs.findFirst({ where: eq(schema.jobs.id, app.jobId) }),
    db.query.interviews.findFirst({ where: eq(schema.interviews.applicationId, app.id), columns: { status: true, deadlineAt: true } }),
    db.query.codingRounds.findFirst({ where: eq(schema.codingRounds.applicationId, app.id), columns: { status: true, deadlineAt: true } }),
    db.query.events.findMany({
      where: and(eq(schema.events.applicationId, app.id), eq(schema.events.visibility, "candidate")),
      orderBy: asc(schema.events.createdAt),
    }),
  ]);
  if (!job) notFound();
  const info = STAGE_INFO[app.stage];
  const s = app.screening;

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <Link href="/dashboard" className="inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-text">
        <ArrowLeft className="size-4" /> My applications
      </Link>

      <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <CompanyMark name={job.company} className="size-12 text-base" />
          <div>
            <div className="text-[13px] text-muted">{job.company}</div>
            <h1 className="text-2xl font-semibold tracking-tight">{job.title}</h1>
          </div>
        </div>
        <Badge tone={info.tone} dot className="self-start !text-[13px] sm:self-center">{info.label}</Badge>
      </div>

      <Card className="mt-6 p-5">
        <StageStepper stage={app.stage} hasCoding={job.codingProblems.length > 0} />
      </Card>

      {isNew && app.stage === "interview" && (
        <Callout tone="good" icon={<PartyPopper />} title="Your resume passed screening" className="mt-4">
          You&apos;re invited to the AI interview. Start whenever you&apos;re ready. We also sent you an email.
        </Callout>
      )}
      {isNew && app.stage === "review" && (
        <Callout tone="accent" icon={<CheckCircle2 />} title="Application received" className="mt-4">
          A member of the hiring team will review your resume personally. We&apos;ll email you when there&apos;s an update.
        </Callout>
      )}

      <NextStep stage={app.stage} appId={app.id} interview={interview} coding={coding} job={job} hr={app.hrSchedule} />

      <div className="mt-8 grid gap-8 md:grid-cols-[1fr_280px]">
        <div className="space-y-8">
          {s && (
            <section>
              <SectionTitle>Resume feedback</SectionTitle>
              <Card className="p-5">
                <p className="text-[14.5px] leading-relaxed">{s.summary}</p>
                {s.strengths.length > 0 && (
                  <div className="mt-5 space-y-3">
                    <div className="text-[12.5px] font-medium text-muted">What stood out</div>
                    {s.strengths.map((st, i) => (
                      <div key={i} className="rounded-xl bg-surface-2 p-3">
                        <div className="text-[13.5px] font-medium">{st.point}</div>
                        <p className="mt-1 flex gap-1.5 text-[12.5px] text-muted italic"><Quote className="mt-0.5 size-3 shrink-0" />{st.evidence}</p>
                      </div>
                    ))}
                  </div>
                )}
                <div className="mt-5">
                  <div className="text-[12.5px] font-medium text-muted">Skills for this role</div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {s.skills.map((k) => (
                      <Badge key={k.skill} tone={k.found ? "good" : "neutral"}>{k.found ? "✓ " : ""}{k.skill}</Badge>
                    ))}
                  </div>
                </div>
                {s.gaps.length > 0 && (
                  <div className="mt-5">
                    <div className="text-[12.5px] font-medium text-muted">Worth strengthening</div>
                    <ul className="mt-2 space-y-1.5 text-[13.5px] text-muted">
                      {s.gaps.map((g, i) => <li key={i} className="flex gap-2"><span className="mt-2 size-1 shrink-0 rounded-full bg-faint" />{g}</li>)}
                    </ul>
                  </div>
                )}
              </Card>
            </section>
          )}
        </div>

        <aside className="space-y-6">
          <section>
            <SectionTitle>Timeline</SectionTitle>
            <ol className="relative space-y-4 border-l border-border pl-4">
              {events.map((e) => (
                <li key={e.id} className="relative">
                  <span className="absolute top-1.5 -left-[21px] size-2.5 rounded-full border-2 border-bg bg-accent" />
                  <div className="text-[13.5px]">{e.message}</div>
                  <div className="text-[12px] text-faint" title={formatDateTime(e.createdAt)}>{timeAgo(e.createdAt)}</div>
                </li>
              ))}
            </ol>
          </section>
          {!["hired", "rejected", "withdrawn"].includes(app.stage) && <WithdrawButton applicationId={app.id} />}
        </aside>
      </div>
    </div>
  );
}

function NextStep({
  stage,
  appId,
  interview,
  coding,
  job,
  hr,
}: {
  stage: string;
  appId: string;
  interview?: { status: string; deadlineAt: Date };
  coding?: { status: string; deadlineAt: Date };
  job: { interviewMinutes: number; interviewQuestions: number; codingMinutes: number; codingProblems: string[] };
  hr: { when: string; mode: string; location: string; note?: string } | null;
}) {
  if (stage === "interview") {
    const started = interview?.status === "active";
    return (
      <Card className="mt-4 overflow-hidden border-accent/30">
        <div className="flex flex-col gap-4 bg-accent-soft/60 p-5 sm:flex-row sm:items-center">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-accent text-white dark:text-black"><Mic className="size-5" /></span>
          <div className="flex-1">
            <div className="font-semibold">{started ? "Your interview is in progress" : "Next: your AI interview"}</div>
            <p className="mt-0.5 text-[13.5px] text-muted">
              {job.interviewQuestions} questions about your projects and this role · about {job.interviewMinutes} minutes · voice or typing
            </p>
          </div>
          <ButtonLink href={`/applications/${appId}/interview`} variant="primary" icon={<ArrowRight />} className="flex-row-reverse">
            {started ? "Continue interview" : "Get ready"}
          </ButtonLink>
        </div>
      </Card>
    );
  }
  if (stage === "coding") {
    const started = coding?.status === "active";
    return (
      <Card className="mt-4 overflow-hidden border-accent/30">
        <div className="flex flex-col gap-4 bg-accent-soft/60 p-5 sm:flex-row sm:items-center">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-accent text-white dark:text-black"><Code2 className="size-5" /></span>
          <div className="flex-1">
            <div className="font-semibold">{started ? "Your coding round is in progress" : "Next: the coding round"}</div>
            <p className="mt-0.5 text-[13.5px] text-muted">{job.codingProblems.length} problems · {job.codingMinutes} minutes · JavaScript or Python</p>
          </div>
          <ButtonLink href={`/applications/${appId}/coding`} variant="primary" icon={<ArrowRight />} className="flex-row-reverse">
            {started ? "Continue" : "Get ready"}
          </ButtonLink>
        </div>
      </Card>
    );
  }
  if (stage === "hr" && hr) {
    return (
      <Card className="mt-4 p-5">
        <div className="flex items-start gap-4">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-good-soft text-good"><CalendarClock className="size-5" /></span>
          <div>
            <div className="font-semibold">HR conversation scheduled</div>
            <div className="mt-2 grid gap-1 text-[13.5px] text-muted">
              <div><span className="text-text">When:</span> {formatDateTime(hr.when)}</div>
              <div><span className="text-text">How:</span> {hr.mode}</div>
              <div className="break-all"><span className="text-text">Where:</span> {hr.location}</div>
              {hr.note && <div className="mt-1">{hr.note}</div>}
            </div>
          </div>
        </div>
      </Card>
    );
  }
  if (stage === "review" || stage === "screening") {
    return (
      <Callout className="mt-4" icon={<CircleDashed />} title="With the hiring team">
        Your application is being reviewed by a person. There&apos;s nothing you need to do right now.
      </Callout>
    );
  }
  if (stage === "offer" || stage === "hired") {
    return (
      <Callout className="mt-4" tone="good" icon={<Sparkles />} title={stage === "hired" ? "Welcome aboard!" : "You have an offer"}>
        The team will contact you directly with the details.
      </Callout>
    );
  }
  return null;
}
