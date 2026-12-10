import Link from "next/link";
import { Logo } from "./Logo";

const COLS = [
  {
    title: "Job seekers",
    links: [
      { href: "/jobs", label: "Browse all jobs" },
      { href: "/jobs?mode=remote", label: "Remote jobs" },
      { href: "/jobs?level=intern", label: "Internships" },
      { href: "/jobs?level=entry", label: "Jobs for freshers" },
      { href: "/dashboard", label: "My applications" },
    ],
  },
  {
    title: "Employers",
    links: [
      { href: "/login?next=/recruit", label: "Recruiter sign in" },
      { href: "/login?next=/recruit/jobs/new", label: "Post a job" },
      { href: "/#fair", label: "Fair hiring" },
    ],
  },
  {
    title: "Career tools",
    links: [
      { href: "/practice", label: "Mock interview" },
      { href: "/tools/ats", label: "ATS resume checker" },
      { href: "/tools/resume", label: "Resume builder" },
      { href: "/#how", label: "How hiring works" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-border bg-surface-2 text-muted">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div className="space-y-3">
          <Logo className="text-text" />
          <p className="max-w-xs text-[14px] leading-relaxed">Find roles at top companies, apply with one resume and get a decision faster. AI does the legwork, people make the call.</p>
        </div>
        {COLS.map((c) => (
          <div key={c.title}>
            <div className="text-[14px] font-medium text-text">{c.title}</div>
            <ul className="mt-3 space-y-2 text-[14px]">
              {c.links.map((l) => (
                <li key={l.label}>
                  <Link href={l.href} className="transition-colors hover:text-accent-text hover:underline">{l.label}</Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-border">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-5 text-[13px] sm:flex-row sm:justify-between sm:px-6">
          <span>© {new Date().getFullYear()} Hirebench. All rights reserved.</span>
          <span>Equal opportunity: every hiring decision is made by people.</span>
        </div>
      </div>
    </footer>
  );
}
