import { ArrowRight, BadgeCheck, Briefcase, Building2, Code2, FileSearch, GraduationCap, Laptop, MapPin, Mic, Quote, Search, ShieldCheck, Timer, UserCheck, Users } from "lucide-react";
import Link from "next/link";
import { CompanyMark, JobCard, MODE_LABEL } from "@/components/JobCard";
import { ButtonLink } from "@/components/ui";
import { listOpenJobs } from "@/lib/server/queries";

const STEPS = [
  { icon: FileSearch, title: "Apply with one resume", text: "Upload a PDF or Word resume. No long forms, no cover letter. See your skill match instantly." },
  { icon: Mic, title: "Live AI interview", text: "Talk with Ava on a video-style call. She knows your resume, asks about your projects and helps when you're stuck." },
  { icon: Code2, title: "Real coding round", text: "Solve problems in JavaScript or Python. Your code runs against real tests, not an opinion." },
  { icon: UserCheck, title: "People decide", text: "The hiring team reviews evidence, transcripts and scores, then makes the final call." },
];

const TRUST = [
  { icon: Quote, title: "Evidence, not guesswork", text: "Every strength in your screening is quoted from your own resume." },
  { icon: ShieldCheck, title: "Fair and private", text: "Age, gender, photos and college rank are never used to score you." },
  { icon: Timer, title: "Fast decisions", text: "Most candidates finish the interview and coding round in under an hour." },
  { icon: Users, title: "Humans in charge", text: "No automatic rejections. A person reviews every application that's below the mark." },
];

export default async function Home() {
  const jobs = await listOpenJobs({}, 60);
  const companies = [...new Set(jobs.map((j) => j.company))];
  const skillCount = new Map<string, number>();
  jobs.forEach((j) => j.skills.forEach((s) => skillCount.set(s, (skillCount.get(s) ?? 0) + 1)));
  const popular = [...skillCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([s]) => s);
  const count = (f: (j: (typeof jobs)[number]) => boolean) => jobs.filter(f).length;
  const categories = [
    { icon: Laptop, label: "Remote", href: "/jobs?mode=remote", n: count((j) => j.workMode === "remote") },
    { icon: Building2, label: "Hybrid", href: "/jobs?mode=hybrid", n: count((j) => j.workMode === "hybrid") },
    { icon: MapPin, label: "On-site", href: "/jobs?mode=onsite", n: count((j) => j.workMode === "onsite") },
    { icon: GraduationCap, label: "Internships", href: "/jobs?level=intern", n: count((j) => j.level === "intern") },
    { icon: Briefcase, label: "Freshers", href: "/jobs?level=entry", n: count((j) => j.level === "entry") },
    { icon: BadgeCheck, label: "Experienced", href: "/jobs?level=mid", n: count((j) => j.level === "mid" || j.level === "senior" || j.level === "lead") },
  ];

  return (
    <>
      {/* Hero with search */}
      <section className="relative overflow-hidden bg-brand-ink text-white">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(60rem_30rem_at_80%_-10%,rgb(10_88_202/0.55),transparent),radial-gradient(40rem_24rem_at_0%_110%,rgb(255_176_32/0.14),transparent)]" />
        <div className="relative mx-auto max-w-7xl px-4 pt-16 pb-20 sm:px-6 lg:pt-24 lg:pb-24">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[12.5px] font-medium text-white/85 ring-1 ring-white/15">
              <span className="size-1.5 rounded-full bg-[#3ddc97]" /> {jobs.length} open {jobs.length === 1 ? "role" : "roles"} at {companies.length} {companies.length === 1 ? "company" : "companies"}
            </span>
            <h1 className="mt-6 text-[40px] leading-[1.05] font-bold tracking-tight text-balance sm:text-[56px]">Find the job that fits your career.</h1>
            <p className="mt-4 max-w-2xl text-[17px] leading-relaxed text-white/70">
              Apply once with your resume, interview live with our AI interviewer, and hear back from a real hiring team, fast.
            </p>
          </div>

          <form action="/jobs" role="search" className="mt-9 grid max-w-4xl gap-2 rounded-xl bg-white p-2 shadow-pop sm:grid-cols-[1fr_200px_auto]">
            <label className="relative">
              <span className="sr-only">Job title, skill or company</span>
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-[#8592a5]" />
              <input name="q" placeholder="Job title, skill or company" className="h-12 w-full rounded-lg bg-transparent pr-3 pl-11 text-[15px] text-[#15202f] placeholder:text-[#8592a5] focus:outline-none" />
            </label>
            <label className="relative border-[#dfe4eb] sm:border-l">
              <span className="sr-only">Work mode</span>
              <MapPin className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-[#8592a5]" />
              <select name="mode" defaultValue="" className="h-12 w-full appearance-none rounded-lg bg-transparent pr-3 pl-11 text-[15px] text-[#15202f] focus:outline-none">
                <option value="">Any location</option>
                {Object.entries(MODE_LABEL).map(([v, l]) => (
                  <option key={v} value={v}>{l}</option>
                ))}
              </select>
            </label>
            <button type="submit" className="h-12 rounded-lg bg-[#0a58ca] px-7 text-[15px] font-semibold text-white transition hover:bg-[#0848a8]">Search jobs</button>
          </form>

          {popular.length > 0 && (
            <div className="mt-5 flex flex-wrap items-center gap-2 text-[13px]">
              <span className="text-white/55">Popular:</span>
              {popular.map((s) => (
                <Link key={s} href={`/jobs?q=${encodeURIComponent(s)}`} className="rounded-full bg-white/8 px-3 py-1 text-white/85 ring-1 ring-white/12 transition hover:bg-white/15">
                  {s}
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Companies hiring */}
      {companies.length > 0 && (
        <section className="border-b border-border bg-surface">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-8 gap-y-4 px-4 py-6 sm:px-6">
            <span className="text-[12.5px] font-semibold tracking-wide text-faint uppercase">Companies hiring now</span>
            {companies.slice(0, 8).map((c) => (
              <Link key={c} href={`/jobs?q=${encodeURIComponent(c)}`} className="flex items-center gap-2 text-[14px] font-semibold text-muted transition hover:text-text">
                <CompanyMark name={c} className="size-8 text-[11px]" /> {c}
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Categories */}
      <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6">
        <h2 className="text-2xl font-bold tracking-tight">Explore jobs by category</h2>
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {categories.map((c) => (
            <Link key={c.label} href={c.href} className="group rounded-xl border border-border bg-surface p-4 shadow-card transition hover:border-accent/40 hover:shadow-pop">
              <span className="grid size-10 place-items-center rounded-lg bg-accent-soft text-accent-text"><c.icon className="size-5" /></span>
              <div className="mt-3 font-semibold group-hover:text-accent">{c.label}</div>
              <div className="text-[12.5px] text-muted">{c.n} {c.n === 1 ? "job" : "jobs"}</div>
            </Link>
          ))}
        </div>
      </section>

      {/* Latest jobs */}
      {jobs.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold tracking-tight">Latest openings</h2>
              <p className="mt-1 text-[14px] text-muted">Fresh roles from teams that respond quickly.</p>
            </div>
            <ButtonLink href="/jobs" variant="secondary" icon={<ArrowRight />} className="flex-row-reverse rounded-full">View all jobs</ButtonLink>
          </div>
          <div className="mt-6 grid gap-3 lg:grid-cols-2">
            {jobs.slice(0, 6).map((j) => (
              <JobCard key={j.id} job={j} compact />
            ))}
          </div>
        </section>
      )}

      {/* How it works */}
      <section id="how" className="mx-auto max-w-7xl scroll-mt-20 px-4 pt-20 sm:px-6">
        <div className="max-w-2xl">
          <div className="text-[12.5px] font-semibold tracking-wide text-accent uppercase">How hiring works</div>
          <h2 className="mt-2 text-3xl font-bold tracking-tight">From application to offer, in four clear steps.</h2>
        </div>
        <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <li key={s.title} className="rounded-xl border border-border bg-surface p-5 shadow-card">
              <div className="flex items-center justify-between">
                <span className="grid size-11 place-items-center rounded-lg bg-accent text-white"><s.icon className="size-5" /></span>
                <span className="text-[13px] font-semibold text-faint">Step {i + 1}</span>
              </div>
              <h3 className="mt-4 font-semibold">{s.title}</h3>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Trust */}
      <section id="fair" className="mx-auto max-w-7xl scroll-mt-20 px-4 pt-20 sm:px-6">
        <div className="grid gap-8 rounded-2xl border border-border bg-surface p-6 shadow-card sm:p-10 lg:grid-cols-[1fr_2fr]">
          <div>
            <div className="text-[12.5px] font-semibold tracking-wide text-accent uppercase">Why candidates trust us</div>
            <h2 className="mt-2 text-2xl font-bold tracking-tight">Fair by design.</h2>
            <p className="mt-2 text-[14px] leading-relaxed text-muted">AI speeds up the process. It never makes the final decision, and it can&apos;t be gamed by hidden text or retries.</p>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            {TRUST.map((t) => (
              <div key={t.title} className="flex gap-3">
                <t.icon className="mt-0.5 size-5 shrink-0 text-accent" />
                <div>
                  <div className="font-semibold">{t.title}</div>
                  <p className="mt-0.5 text-[13.5px] leading-relaxed text-muted">{t.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Employer CTA */}
      <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6">
        <div className="flex flex-col items-start justify-between gap-6 rounded-2xl bg-accent px-6 py-10 text-white sm:flex-row sm:items-center sm:px-10 dark:bg-accent-soft">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">Hiring? Reach candidates who are ready to interview.</h2>
            <p className="mt-1.5 text-white/80">Post a role and review screened, interviewed and tested candidates on one page.</p>
          </div>
          <div className="flex shrink-0 gap-3">
            <ButtonLink href="/login?next=/recruit/jobs/new" size="lg" className="rounded-full bg-white text-[#0a58ca] hover:bg-white/90">Post a job</ButtonLink>
            <ButtonLink href="/signup" size="lg" variant="ghost" className="rounded-full text-white ring-1 ring-white/40 hover:bg-white/10 hover:text-white">Create account</ButtonLink>
          </div>
        </div>
      </section>
    </>
  );
}
