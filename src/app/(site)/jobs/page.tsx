import { Search, SearchX } from "lucide-react";
import type { Metadata } from "next";
import { JobCard, LEVEL_LABEL, MODE_LABEL } from "@/components/JobCard";
import { Button, ButtonLink, Empty, Input, Select } from "@/components/ui";
import { listOpenJobs } from "@/lib/server/queries";

export const metadata: Metadata = { title: "Open roles" };

export default async function JobsPage({ searchParams }: PageProps<"/jobs">) {
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() || undefined;
  const filters = { q: one(sp.q), mode: one(sp.mode), level: one(sp.level) };
  const jobs = await listOpenJobs(filters);
  const filtered = Boolean(filters.q || filters.mode || filters.level);

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Open roles</h1>
      <p className="mt-2 text-muted">Apply with your resume. You&apos;ll see every step of the process and what happens next.</p>

      <form className="mt-8 grid gap-2 rounded-2xl border border-border bg-surface p-2 shadow-card sm:grid-cols-[1fr_170px_170px_auto]" role="search">
        <label className="relative">
          <span className="sr-only">Search</span>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-faint" />
          <Input name="q" defaultValue={filters.q} placeholder="Role, company, skill or city" className="border-transparent pl-9 shadow-none" />
        </label>
        <Select name="mode" defaultValue={filters.mode ?? ""} aria-label="Work mode" className="border-transparent bg-surface-2 shadow-none">
          <option value="">Any work mode</option>
          {Object.entries(MODE_LABEL).map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
        </Select>
        <Select name="level" defaultValue={filters.level ?? ""} aria-label="Level" className="border-transparent bg-surface-2 shadow-none">
          <option value="">Any level</option>
          {Object.entries(LEVEL_LABEL).map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
        </Select>
        <Button type="submit" variant="primary">Search</Button>
      </form>

      <div className="mt-6 flex items-center justify-between text-[13px] text-muted">
        <span>{jobs.length} {jobs.length === 1 ? "role" : "roles"}{filtered ? " match your search" : " open"}</span>
        {filtered && <ButtonLink href="/jobs" variant="ghost" size="sm">Clear filters</ButtonLink>}
      </div>

      {jobs.length ? (
        <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {jobs.map((j) => (
            <JobCard key={j.id} job={j} />
          ))}
        </div>
      ) : (
        <Empty icon={<SearchX />} title="No roles match" action={<ButtonLink href="/jobs">Show all roles</ButtonLink>}>
          Try a broader search, or remove a filter.
        </Empty>
      )}
    </div>
  );
}
