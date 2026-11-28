import { Search, SearchX, SlidersHorizontal } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { JobCard, LEVEL_LABEL, MODE_LABEL } from "@/components/JobCard";
import { Button, ButtonLink, cn, Empty } from "@/components/ui";
import { listOpenJobs } from "@/lib/server/queries";

export const metadata: Metadata = { title: "Jobs" };

export default async function JobsPage({ searchParams }: PageProps<"/jobs">) {
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() || undefined;
  const filters = { q: one(sp.q), mode: one(sp.mode), level: one(sp.level) };
  const jobs = await listOpenJobs(filters);
  const filtered = Boolean(filters.q || filters.mode || filters.level);

  const href = (patch: Partial<typeof filters>) => {
    const p = new URLSearchParams();
    const next = { ...filters, ...patch };
    Object.entries(next).forEach(([k, v]) => v && p.set(k, v));
    const s = p.toString();
    return s ? `/jobs?${s}` : "/jobs";
  };

  const group = (title: string, name: "mode" | "level", options: Record<string, string>) => (
    <div className="border-t border-border px-4 py-4 first:border-t-0">
      <div className="text-[13px] font-semibold">{title}</div>
      <ul className="mt-2.5 space-y-1">
        {[["", `Any ${title.toLowerCase()}`] as const, ...Object.entries(options)].map(([v, l]) => {
          const active = (filters[name] ?? "") === v;
          return (
            <li key={v}>
              <Link href={href({ [name]: v || undefined })} className={cn("flex items-center gap-2.5 rounded-md px-2 py-1.5 text-[13.5px] transition", active ? "bg-accent-soft font-medium text-accent-text" : "text-muted hover:bg-surface-2 hover:text-text")}>
                <span className={cn("grid size-4 place-items-center rounded-full border", active ? "border-accent" : "border-border-strong")}>{active && <span className="size-2 rounded-full bg-accent" />}</span>
                {l}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );

  return (
    <>
      <div className="border-b border-border bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
          <form className="grid gap-2 sm:grid-cols-[1fr_auto]" role="search">
            {filters.mode && <input type="hidden" name="mode" value={filters.mode} />}
            {filters.level && <input type="hidden" name="level" value={filters.level} />}
            <label className="relative">
              <span className="sr-only">Search jobs</span>
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-faint" />
              <input name="q" defaultValue={filters.q} placeholder="Search by job title, skill, company or city" className="h-12 w-full rounded-lg border border-border-strong bg-surface pr-3 pl-11 text-[15px] placeholder:text-faint focus:border-accent focus:ring-4 focus:ring-[var(--ring)] focus:outline-none" />
            </label>
            <Button type="submit" variant="primary" size="lg" className="rounded-lg px-8">Search</Button>
          </form>
        </div>
      </div>

      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-8 sm:px-6 lg:grid-cols-[260px_1fr]">
        <aside className="h-fit rounded-xl border border-border bg-surface shadow-card lg:sticky lg:top-24">
          <div className="flex items-center gap-2 border-b border-border px-4 py-3 text-[14px] font-semibold">
            <SlidersHorizontal className="size-4" /> Filters
            {filtered && <Link href="/jobs" className="ml-auto text-[12.5px] font-medium text-accent hover:underline">Clear all</Link>}
          </div>
          {group("Work mode", "mode", MODE_LABEL)}
          {group("Experience", "level", LEVEL_LABEL)}
        </aside>

        <section>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h1 className="text-[20px] font-bold tracking-tight">
              {filters.q ? <>Jobs for &ldquo;{filters.q}&rdquo;</> : "All jobs"}
            </h1>
            <span className="text-[13px] text-muted">{jobs.length} {jobs.length === 1 ? "result" : "results"} · newest first</span>
          </div>
          {jobs.length ? (
            <div className="mt-4 space-y-3">
              {jobs.map((j) => (
                <JobCard key={j.id} job={j} />
              ))}
            </div>
          ) : (
            <Empty icon={<SearchX />} title="No jobs match your search" action={<ButtonLink href="/jobs">Show all jobs</ButtonLink>}>
              Try a broader keyword, or remove a filter.
            </Empty>
          )}
        </section>
      </div>
    </>
  );
}
