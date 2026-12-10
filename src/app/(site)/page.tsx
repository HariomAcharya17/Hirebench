import { ArrowRight, BadgeCheck, Briefcase, Building2, Code2, FilePen, FileSearch, Gauge, GraduationCap, Laptop, MapPin, Mic, MessagesSquare, Quote, Search, ShieldCheck, Timer, UserCheck, Users } from "lucide-react";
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

const TOOLS = [
  { icon: MessagesSquare, href: "/practice", title: "Mock interview", text: "Practise a live voice interview for Full-Stack, Frontend, Backend, AI/ML, UI/UX and 10 more roles. Get a scored report with tips." },
  { icon: Gauge, href: "/tools/ats", title: "ATS resume checker", text: "See how applicant tracking systems read your resume, which keywords are missing, and exactly what to fix to reach 100." },
  { icon: FilePen, href: "/tools/resume", title: "Resume builder", text: "Pick a clean, ATS-safe template, let AI sharpen your bullets, and download a PDF in minutes." },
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
      <section className="relative overflow-hidden border-b border-border">
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_55%_at_50%_0%,var(--accent-soft),transparent_70%)] opacity-80" />
        <div className="relative mx-auto max-w-4xl px-4 pt-14 pb-14 text-center sm:px-6 lg:pt-24 lg:pb-20">
          <span className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3.5 py-1.5 text-[13px] text-muted">
            <span className="size-2 rounded-full bg-good" />
            {jobs.length} open {jobs.length === 1 ? "role" : "roles"} at {companies.length} {companies.length === 1 ? "company" : "companies"}
          </span>
          <h1 className="mt-6 text-[38px] leading-[1.1] font-normal tracking-tight text-balance sm:text-[56px]">
            Find a job that fits <span className="text-accent-text">your career</span>
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-[16px] leading-relaxed text-muted sm:text-[18px]">
            Apply once with your resume, interview live with our AI interviewer, and hear back from a real hiring team, fast.
          </p>

          <form
            action="/jobs"
            role="search"
            className="mx-auto mt-9 flex max-w-3xl flex-col gap-1 rounded-[28px] border border-border bg-surface p-1.5 shadow-[0_1px_6px_rgb(32_33_36/0.12)] transition-shadow focus-within:shadow-[0_2px_10px_rgb(32_33_36/0.2)] hover:shadow-[0_2px_10px_rgb(32_33_36/0.18)] sm:flex-row sm:items-center sm:rounded-full dark:shadow-none"
          >
            <label className="relative flex-1">
              <span className="sr-only">Job title, skill or company</span>
              <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-faint" />
              <input name="q" placeholder="Job title, skill or company" className="h-12 w-full rounded-full bg-transparent pr-3 pl-12 text-[16px] placeholder:text-faint focus:outline-none" />
            </label>
            <span className="hidden h-7 w-px bg-border sm:block" />
            <label className="relative sm:w-48">
              <span className="sr-only">Work mode</span>
              <MapPin className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-faint" />
              <select name="mode" defaultValue="" className="h-12 w-full appearance-none rounded-full bg-transparent pr-3 pl-12 text-left text-[15px] focus:outline-none">
                <option value="">Any location</option>
                {Object.entries(MODE_LABEL).map(([v, l]) => (
                  <option key={v} value={v}>{l}</option>
                ))}
              </select>
            </label>
            <button type="submit" className="h-12 rounded-full bg-accent px-7 text-[15px] font-medium text-white transition hover:bg-accent-hover hover:shadow-[0_1px_3px_rgb(60_64_67/0.3)] dark:text-[#202124]">
              Search jobs
            </button>
          </form>

          {popular.length > 0 && (
            <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-[13px]">
              <span className="text-faint">Popular:</span>
              {popular.map((s) => (
                <Link key={s} href={`/jobs?q=${encodeURIComponent(s)}`} className="rounded-full border border-border-strong bg-surface px-3.5 py-1.5 font-medium text-muted transition-colors hover:border-accent hover:bg-accent-soft hover:text-accent-text">
                  {s}
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Companies hiring */}
      {companies.length > 0 && (
        <section className="border-b border-border bg-surface-2">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-8 gap-y-4 px-4 py-5 sm:px-6">
            <span className="text-[13px] text-muted">Companies hiring now</span>
            {companies.slice(0, 8).map((c) => (
              <Link key={c} href={`/jobs?q=${encodeURIComponent(c)}`} className="flex items-center gap-2 rounded-full py-1 pr-3 pl-1 text-[14px] font-medium text-text transition hover:bg-surface-3">
                <CompanyMark name={c} className="size-8 text-[11px]" /> {c}
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Categories */}
      <section className="reveal mx-auto max-w-7xl px-4 pt-20 sm:px-6">
        <h2 className="text-[28px] leading-tight font-normal tracking-tight sm:text-[32px]">Explore jobs by category</h2>
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {categories.map((c) => (
            <Link key={c.label} href={c.href} className="group rounded-2xl border border-border bg-surface p-4 transition-[border-color,box-shadow] duration-200 hover:border-transparent hover:shadow-pop">
              <span className="grid size-10 place-items-center rounded-full bg-accent-soft text-accent-text"><c.icon className="size-5" strokeWidth={1.75} /></span>
              <div className="mt-4 font-medium">{c.label}</div>
              <div className="text-[12.5px] text-muted">{c.n} {c.n === 1 ? "job" : "jobs"}</div>
            </Link>
          ))}
        </div>
      </section>

      {/* Latest jobs */}
      {jobs.length > 0 && (
        <section className="reveal mx-auto max-w-7xl px-4 pt-20 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-[28px] leading-tight font-normal tracking-tight sm:text-[32px]">Latest openings</h2>
              <p className="mt-1 text-[14px] text-muted">Fresh roles from teams that respond quickly.</p>
            </div>
            <ButtonLink href="/jobs" variant="secondary" icon={<ArrowRight />} className="flex-row-reverse">View all jobs</ButtonLink>
          </div>
          <div className="mt-6 grid gap-3 lg:grid-cols-2">
            {jobs.slice(0, 6).map((j) => (
              <JobCard key={j.id} job={j} compact />
            ))}
          </div>
        </section>
      )}

      {/* Career tools */}
      <section className="reveal mx-auto max-w-7xl px-4 pt-24 sm:px-6">
        <div className="max-w-2xl">
          <div className="text-[14px] font-medium text-accent-text">Free career tools</div>
          <h2 className="mt-2 text-[28px] leading-tight font-normal tracking-tight sm:text-[36px]">Get interview-ready before you apply.</h2>
        </div>
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {TOOLS.map((t) => (
            <Link key={t.href} href={t.href} className="group flex flex-col rounded-2xl border border-border bg-surface p-6 transition-[border-color,box-shadow] duration-200 hover:border-transparent hover:shadow-pop">
              <span className="grid size-12 place-items-center rounded-full bg-accent-soft text-accent-text"><t.icon className="size-6" strokeWidth={1.75} /></span>
              <h3 className="mt-5 text-[18px] font-medium">{t.title}</h3>
              <p className="mt-2 flex-1 text-[14px] leading-relaxed text-muted">{t.text}</p>
              <span className="mt-5 inline-flex items-center gap-1.5 text-[14px] font-medium text-accent-text">Open <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" /></span>
            </Link>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="reveal mx-auto max-w-7xl scroll-mt-20 px-4 pt-24 sm:px-6">
        <div className="max-w-2xl">
          <div className="text-[14px] font-medium text-accent-text">How hiring works</div>
          <h2 className="mt-2 text-[28px] leading-tight font-normal tracking-tight sm:text-[36px]">From application to offer, in four clear steps.</h2>
        </div>
        <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <li key={s.title} className="rounded-2xl bg-surface-2 p-6">
              <div className="flex items-center justify-between">
                <span className="grid size-9 place-items-center rounded-full bg-accent text-[15px] font-medium text-white dark:text-[#202124]">{i + 1}</span>
                <s.icon className="size-5 text-muted" strokeWidth={1.75} />
              </div>
              <h3 className="mt-5 text-[16px] font-medium">{s.title}</h3>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Trust */}
      <section id="fair" className="reveal mx-auto max-w-7xl scroll-mt-20 px-4 pt-24 sm:px-6">
        <div className="grid gap-10 rounded-3xl border border-border bg-surface p-6 sm:p-10 lg:grid-cols-[1fr_2fr]">
          <div>
            <div className="text-[14px] font-medium text-accent-text">Why candidates trust us</div>
            <h2 className="mt-2 text-[28px] leading-tight font-normal tracking-tight sm:text-[32px]">Fair by design.</h2>
            <p className="mt-2 text-[14px] leading-relaxed text-muted">AI speeds up the process. It never makes the final decision, and it can&apos;t be gamed by hidden text or retries.</p>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            {TRUST.map((t) => (
              <div key={t.title} className="flex gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-text"><t.icon className="size-[18px]" strokeWidth={1.75} /></span>
                <div>
                  <div className="font-medium">{t.title}</div>
                  <p className="mt-0.5 text-[13.5px] leading-relaxed text-muted">{t.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Employer CTA */}
      <section className="reveal mx-auto max-w-7xl px-4 pt-20 sm:px-6">
        <div className="flex flex-col items-start justify-between gap-6 rounded-3xl bg-accent-soft px-6 py-10 sm:flex-row sm:items-center sm:px-12 sm:py-12">
          <div>
            <h2 className="text-[26px] leading-tight font-normal tracking-tight sm:text-[30px]">Hiring? Reach candidates who are ready to interview.</h2>
            <p className="mt-2 text-muted">Post a role and review screened, interviewed and tested candidates on one page.</p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-3">
            <ButtonLink href="/login?next=/recruit/jobs/new" size="lg" variant="primary">Post a job</ButtonLink>
            <ButtonLink href="/signup" size="lg" variant="secondary">Create account</ButtonLink>
          </div>
        </div>
      </section>
    </>
  );
}
