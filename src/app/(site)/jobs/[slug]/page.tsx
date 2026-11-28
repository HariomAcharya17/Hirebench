import { and, eq } from "drizzle-orm";
import { ArrowLeft, Banknote, Briefcase, CheckCircle2, Clock, Code2, MapPin, Mic, ScanEye } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CompanyMark, LEVEL_LABEL, MODE_LABEL } from "@/components/JobCard";
import { Badge, ButtonLink, Card } from "@/components/ui";
import { db, schema } from "@/db";
import { getUser, isStaff } from "@/lib/server/auth";
import { getJobBySlug } from "@/lib/server/queries";
import { formatSalary } from "@/lib/text";

export async function generateMetadata({ params }: PageProps<"/jobs/[slug]">): Promise<Metadata> {
  const job = await getJobBySlug((await params).slug);
  return { title: job ? `${job.title} at ${job.company}` : "Job not found" };
}

export default async function JobPage({ params }: PageProps<"/jobs/[slug]">) {
  const { slug } = await params;
  const [job, user] = await Promise.all([getJobBySlug(slug), getUser()]);
  if (!job || (job.status !== "open" && !isStaff(user))) notFound();

  const existing = user
    ? await db.query.applications.findFirst({
        where: and(eq(schema.applications.jobId, job.id), eq(schema.applications.userId, user.id)),
        columns: { id: true },
      })
    : null;
  const salary = formatSalary(job.salaryMin, job.salaryMax, job.currency);
  const steps = [
    { icon: ScanEye, label: "Resume screening", text: "Instant, with evidence" },
    { icon: Mic, label: "AI interview", text: `${job.interviewQuestions} questions · about ${job.interviewMinutes} min` },
    ...(job.codingProblems.length ? [{ icon: Code2, label: "Coding round", text: `${job.codingProblems.length} problems · ${job.codingMinutes} min` }] : []),
    { icon: Briefcase, label: "Team review & HR", text: "A person decides" },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <Link href="/jobs" className="inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-text">
        <ArrowLeft className="size-4" /> All roles
      </Link>
      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_340px]">
        <div className="min-w-0">
          <div className="flex items-start gap-4">
            <CompanyMark name={job.company} className="size-14 text-lg" />
            <div>
              <div className="text-muted">{job.company}</div>
              <h1 className="mt-0.5 text-3xl font-semibold tracking-tight">{job.title}</h1>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-[13.5px] text-muted">
            <span className="inline-flex items-center gap-1.5"><MapPin className="size-4" /> {job.location}</span>
            <span className="inline-flex items-center gap-1.5"><Briefcase className="size-4" /> {job.employmentType} · {LEVEL_LABEL[job.level]}</span>
            {salary && <span className="inline-flex items-center gap-1.5"><Banknote className="size-4" /> {salary} / year</span>}
            <Badge tone="accent">{MODE_LABEL[job.workMode]}</Badge>
            {job.status !== "open" && <Badge tone="warn">{job.status === "draft" ? "Draft (only staff can see this)" : "Closed"}</Badge>}
          </div>
          <p className="mt-6 text-[17px] leading-relaxed text-pretty">{job.summary}</p>
          <JobDescription text={job.description} />
          <div className="mt-8 grid gap-6 sm:grid-cols-2">
            <div>
              <h2 className="text-[13px] font-semibold tracking-wide text-muted uppercase">Required skills</h2>
              <div className="mt-3 flex flex-wrap gap-1.5">{job.skills.map((s) => <Badge key={s} tone="accent">{s}</Badge>)}</div>
            </div>
            {job.niceToHave.length > 0 && (
              <div>
                <h2 className="text-[13px] font-semibold tracking-wide text-muted uppercase">Nice to have</h2>
                <div className="mt-3 flex flex-wrap gap-1.5">{job.niceToHave.map((s) => <Badge key={s}>{s}</Badge>)}</div>
              </div>
            )}
          </div>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <Card className="p-5">
            {existing ? (
              <>
                <div className="flex items-center gap-2 font-medium text-good"><CheckCircle2 className="size-5" /> You&apos;ve applied</div>
                <p className="mt-1.5 text-[13.5px] text-muted">Track your progress and continue with the next step.</p>
                <ButtonLink href={`/applications/${existing.id}`} variant="primary" className="mt-4 w-full">View application</ButtonLink>
              </>
            ) : isStaff(user) ? (
              <>
                <div className="font-medium">You&apos;re signed in as hiring staff</div>
                <p className="mt-1.5 text-[13.5px] text-muted">Staff accounts can&apos;t apply. Manage this role from the console.</p>
                <ButtonLink href={`/recruit/jobs/${job.id}`} variant="secondary" className="mt-4 w-full">Edit role</ButtonLink>
              </>
            ) : job.status === "open" ? (
              <>
                <div className="font-semibold">Ready to apply?</div>
                <p className="mt-1.5 text-[13.5px] text-muted">Upload your resume. You&apos;ll get your screening result straight away.</p>
                <ButtonLink href={user ? `/jobs/${job.slug}/apply` : `/signup?next=${encodeURIComponent(`/jobs/${job.slug}/apply`)}`} variant="primary" size="lg" className="mt-4 w-full">
                  Apply now
                </ButtonLink>
                {!user && <p className="mt-2 text-center text-[12.5px] text-faint">You&apos;ll create a free account first.</p>}
              </>
            ) : (
              <div className="text-[13.5px] text-muted">This role isn&apos;t accepting applications.</div>
            )}
          </Card>
          <Card className="p-5">
            <div className="flex items-center gap-2 text-[13px] font-semibold"><Clock className="size-4 text-accent" /> What to expect</div>
            <ol className="mt-4 space-y-4">
              {steps.map((s, i) => (
                <li key={s.label} className="flex gap-3">
                  <span className="relative grid size-8 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent-text">
                    <s.icon className="size-4" />
                    {i < steps.length - 1 && <span className="absolute top-9 left-1/2 h-4 w-px bg-border" />}
                  </span>
                  <div>
                    <div className="text-[13.5px] font-medium">{s.label}</div>
                    <div className="text-[12.5px] text-muted">{s.text}</div>
                  </div>
                </li>
              ))}
            </ol>
          </Card>
        </aside>
      </div>
    </div>
  );
}

/** Renders plain text with blank-line paragraphs, "- " bullets and short heading lines. */
function JobDescription({ text }: { text: string }) {
  const blocks = text.split(/\n{2,}/);
  return (
    <div className="mt-6 space-y-5 text-[15px] leading-relaxed">
      {blocks.map((b, i) => {
        const lines = b.split("\n").map((l) => l.trim()).filter(Boolean);
        const heading = lines.length > 1 && !lines[0]!.startsWith("- ") && lines[0]!.length < 50 && !/[.:]$/.test(lines[0]!) ? lines.shift() : null;
        const bullets = lines.every((l) => l.startsWith("- "));
        return (
          <div key={i}>
            {heading && <h2 className="mb-2 font-semibold">{heading}</h2>}
            {bullets ? (
              <ul className="space-y-1.5">
                {lines.map((l, j) => (
                  <li key={j} className="flex gap-2.5 text-muted">
                    <span className="mt-2.5 size-1.5 shrink-0 rounded-full bg-accent" />
                    {l.slice(2)}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted">{lines.join(" ")}</p>
            )}
          </div>
        );
      })}
    </div>
  );
}
