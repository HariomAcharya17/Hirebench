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
    title: "Hiring process",
    links: [
      { href: "/#how", label: "How it works" },
      { href: "/#how", label: "AI interview" },
      { href: "/#how", label: "Coding round" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="mt-16 bg-brand-ink text-white/70">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div className="space-y-3 [&_.text-muted]:text-white/50">
          <Logo className="text-white" />
          <p className="max-w-xs text-[13.5px] leading-relaxed">Find roles at top companies, apply with one resume and get a decision faster. AI does the legwork, people make the call.</p>
        </div>
        {COLS.map((c) => (
          <div key={c.title}>
            <div className="text-[13px] font-semibold tracking-wide text-white uppercase">{c.title}</div>
            <ul className="mt-4 space-y-2.5 text-[13.5px]">
              {c.links.map((l) => (
                <li key={l.label}>
                  <Link href={l.href} className="hover:text-white">{l.label}</Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-5 text-[12.5px] text-white/45 sm:flex-row sm:justify-between sm:px-6">
          <span>© {new Date().getFullYear()} Hirebench. All rights reserved.</span>
          <span>Equal opportunity: every hiring decision is made by people.</span>
        </div>
      </div>
    </footer>
  );
}
