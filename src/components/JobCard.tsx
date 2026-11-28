import { ArrowUpRight, Banknote, MapPin } from "lucide-react";
import Link from "next/link";
import type { Job } from "@/db/schema";
import { formatSalary } from "@/lib/text";
import { Badge } from "./ui";

export const MODE_LABEL = { remote: "Remote", hybrid: "Hybrid", onsite: "On-site" } as const;
export const LEVEL_LABEL = { intern: "Internship", entry: "Entry level", mid: "Mid level", senior: "Senior", lead: "Lead" } as const;

export function CompanyMark({ name, className = "size-10 text-sm" }: { name: string; className?: string }) {
  const hue = [...name].reduce((a, ch) => (a * 33 + ch.charCodeAt(0)) % 360, 11);
  return (
    <span className={`grid shrink-0 place-items-center rounded-xl font-semibold ${className}`} style={{ background: `oklch(0.94 0.04 ${hue})`, color: `oklch(0.42 0.12 ${hue})` }} aria-hidden>
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

export function JobCard({ job }: { job: Job }) {
  const salary = formatSalary(job.salaryMin, job.salaryMax, job.currency);
  return (
    <Link href={`/jobs/${job.slug}`} className="group flex flex-col rounded-2xl border border-border bg-surface p-5 shadow-card transition hover:-translate-y-0.5 hover:border-border-strong hover:shadow-pop">
      <div className="flex items-start gap-3">
        <CompanyMark name={job.company} />
        <div className="min-w-0 flex-1">
          <div className="text-[13px] text-muted">{job.company}</div>
          <h3 className="mt-0.5 font-semibold leading-snug tracking-tight group-hover:text-accent">{job.title}</h3>
        </div>
        <ArrowUpRight className="size-4 shrink-0 text-faint transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent" />
      </div>
      <p className="mt-3 line-clamp-2 text-[13.5px] leading-relaxed text-muted">{job.summary}</p>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12.5px] text-muted">
        <span className="inline-flex items-center gap-1">
          <MapPin className="size-3.5" /> {job.location}
        </span>
        {salary && (
          <span className="inline-flex items-center gap-1">
            <Banknote className="size-3.5" /> {salary}
          </span>
        )}
      </div>
      <div className="mt-4 flex flex-wrap gap-1.5">
        <Badge tone="accent">{MODE_LABEL[job.workMode]}</Badge>
        <Badge>{LEVEL_LABEL[job.level]}</Badge>
        {job.skills.slice(0, 3).map((s) => (
          <Badge key={s}>{s}</Badge>
        ))}
      </div>
    </Link>
  );
}
