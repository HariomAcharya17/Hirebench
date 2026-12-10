import { Banknote, Briefcase, Clock, MapPin, Sparkles } from "lucide-react";
import Link from "next/link";
import type { Job } from "@/db/schema";
import { formatSalary, timeAgo } from "@/lib/text";
import { Badge, cn } from "./ui";

export const MODE_LABEL = { remote: "Remote", hybrid: "Hybrid", onsite: "On-site" } as const;
export const LEVEL_LABEL = { intern: "Internship", entry: "Entry level", mid: "Mid level", senior: "Senior", lead: "Lead" } as const;

export function CompanyMark({ name, className = "size-12 text-base" }: { name: string; className?: string }) {
  const hue = [...name].reduce((a, ch) => (a * 33 + ch.charCodeAt(0)) % 40, 11) + 50;
  return (
    <span
      className={cn("grid shrink-0 place-items-center rounded-xl font-medium", className)}
      style={{ background: `oklch(0.94 0.035 ${hue * 6})`, color: `oklch(0.42 0.11 ${hue * 6})` }}
      aria-hidden
    >
      {name
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase())
        .join("")}
    </span>
  );
}

/** A job as a list row, the way large career sites show search results. */
export function JobCard({ job, compact = false }: { job: Job; compact?: boolean }) {
  const salary = formatSalary(job.salaryMin, job.salaryMax, job.currency);
  return (
    <Link
      href={`/jobs/${job.slug}`}
      className="group relative flex gap-4 rounded-2xl border border-border bg-surface p-4 transition-[border-color,box-shadow] duration-200 hover:border-transparent hover:shadow-pop sm:p-5"
    >
      <CompanyMark name={job.company} className="size-10 text-sm sm:size-12 sm:text-base" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
          <div className="min-w-0">
            <h3 className="text-[17px] leading-snug font-medium text-text group-hover:text-accent-text">{job.title}</h3>
            <div className="mt-0.5 text-[14px] text-muted">{job.company}</div>
          </div>
          <span className="inline-flex items-center gap-1 text-[12px] text-faint">
            <Clock className="size-3.5" /> {timeAgo(job.createdAt)}
          </span>
        </div>
        <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13px] text-muted">
          <span className="inline-flex items-center gap-1.5"><MapPin className="size-3.5" /> {job.location} · {MODE_LABEL[job.workMode]}</span>
          <span className="inline-flex items-center gap-1.5"><Briefcase className="size-3.5" /> {LEVEL_LABEL[job.level]} · {job.employmentType}</span>
          {salary && <span className="inline-flex items-center gap-1.5"><Banknote className="size-3.5" /> {salary}</span>}
        </div>
        {!compact && <p className="mt-2.5 line-clamp-2 text-[13.5px] leading-relaxed text-muted">{job.summary}</p>}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {job.skills.slice(0, compact ? 3 : 5).map((s) => (
            <Badge key={s} className="bg-surface px-2.5 py-1 text-[12px] text-muted">{s}</Badge>
          ))}
          <Badge tone="good" className="ml-auto px-2.5 py-1 text-[12px]"><Sparkles className="size-3" /> Easy apply</Badge>
        </div>
      </div>
    </Link>
  );
}
