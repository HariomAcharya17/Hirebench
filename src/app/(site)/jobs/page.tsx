import { Check, Search, SearchX } from "lucide-react";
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

  /** One row of filter chips, Material style: the chosen chip is filled and shows a check. */
  const chips = (title: string, name: "mode" | "level", options: Record<string, string>) => (
    <div className="flex items-center gap-2">
      <span className="w-24 shrink-0 text-[13px] text-muted">{title}</span>
      <div className="scroll-thin -my-1 flex gap-2 overflow-x-auto py-1">
        {Object.entries(options).map(([v, l]) => {
          const active = filters[name] === v;
          return (
            <Link
              key={v}
              href={href({ [name]: active ? undefined : v })}
              aria-pressed={active}
              className={cn(
                "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-[13.5px] font-medium transition",
                active ? "border-transparent bg-accent-soft text-accent-text" : "border-border-strong text-muted hover:bg-surface-2 hover:text-text",
              )}
            >
              {active && <Check className="size-4" />}
              {l}
            </Link>
          );
        })}
      </div>
    </div>
  );

  return (
    <>
      <div className="border-b border-border bg-surface">
        <div className="mx-auto max-w-5xl px-4 pt-6 pb-4 sm:px-6">
          <form className="flex items-center gap-1 rounded-full border border-border bg-surface p-1.5 shadow-[0_1px_6px_rgb(32_33_36/0.1)] transition-shadow focus-within:shadow-[0_2px_10px_rgb(32_33_36/0.18)] dark:shadow-none" role="search">
            {filters.mode && <input type="hidden" name="mode" value={filters.mode} />}
            {filters.level && <input type="hidden" name="level" value={filters.level} />}
            <label className="relative flex-1">
              <span className="sr-only">Search jobs</span>
              <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-faint" />
              <input name="q" defaultValue={filters.q} placeholder="Search by job title, skill, company or city" className="h-11 w-full rounded-full bg-transparent pr-3 pl-12 text-[15px] placeholder:text-faint focus:outline-none" />
            </label>
            <Button type="submit" variant="primary" className="h-11 px-6">Search</Button>
          </form>
          <div className="mt-4 space-y-2">
            {chips("Work mode", "mode", MODE_LABEL)}
            {chips("Experience", "level", LEVEL_LABEL)}
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
        <section>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1 className="text-[22px] font-normal tracking-tight">
              {filters.q ? <>Jobs for &ldquo;{filters.q}&rdquo;</> : "All jobs"}
            </h1>
            <div className="flex items-center gap-3 text-[13px] text-muted">
              <span>{jobs.length} {jobs.length === 1 ? "result" : "results"} · newest first</span>
              {filtered && <Link href="/jobs" className="rounded-full px-3 py-1.5 font-medium text-accent-text hover:bg-accent-soft">Clear filters</Link>}
            </div>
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
