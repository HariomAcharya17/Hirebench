import { AlertTriangle, EyeOff, Search, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ScoreChip } from "@/components/ScoreChip";
import { Avatar, Badge, Button, ButtonLink, Card, Empty, Input, PageHeader, Select } from "@/components/ui";
import { db, schema } from "@/db";
import { STAGES } from "@/db/schema";
import { requireStaff } from "@/lib/server/auth";
import { listCandidates } from "@/lib/server/recruitQueries";
import { STAGE_INFO } from "@/lib/stages";
import { blindName, timeAgo } from "@/lib/text";

export const metadata: Metadata = { title: "Candidates" };

export default async function Candidates({ searchParams }: PageProps<"/recruit/candidates">) {
  await requireStaff();
  const sp = await searchParams;
  const one = (k: string) => {
    const v = sp[k];
    return (Array.isArray(v) ? v[0] : v)?.trim() || undefined;
  };
  const filters = { q: one("q"), stage: one("stage"), job: one("job"), sort: one("sort"), flagged: one("flagged") === "1" };
  const blind = one("blind") === "1";
  const [rows, jobs] = await Promise.all([listCandidates(filters), db.select({ id: schema.jobs.id, title: schema.jobs.title }).from(schema.jobs)]);
  const params = new URLSearchParams(Object.entries({ ...filters, flagged: filters.flagged ? "1" : undefined }).filter((e): e is [string, string] => typeof e[1] === "string"));
  const toggleBlind = new URLSearchParams(params);
  if (!blind) toggleBlind.set("blind", "1");

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-8">
      <PageHeader
        title="Candidates"
        description="Every applicant across your jobs. Sort by overall score to see the strongest first."
        actions={
          <ButtonLink href={`/recruit/candidates?${toggleBlind}`} variant={blind ? "soft" : "secondary"} icon={<EyeOff />}>
            {blind ? "Blind review on" : "Blind review"}
          </ButtonLink>
        }
      />

      <form className="grid gap-2 rounded-2xl border border-border bg-surface p-2 shadow-card md:grid-cols-[1fr_180px_200px_150px_auto]">
        {blind && <input type="hidden" name="blind" value="1" />}
        <label className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-faint" />
          <Input name="q" defaultValue={filters.q} placeholder="Search name or email" className="border-transparent pl-9 shadow-none" aria-label="Search" />
        </label>
        <Select name="stage" defaultValue={filters.stage ?? ""} aria-label="Stage" className="border-transparent bg-surface-2 shadow-none">
          <option value="">All stages</option>
          <option value="active">All active</option>
          {STAGES.map((s) => <option key={s} value={s}>{STAGE_INFO[s].label}</option>)}
        </Select>
        <Select name="job" defaultValue={filters.job ?? ""} aria-label="Job" className="border-transparent bg-surface-2 shadow-none">
          <option value="">All jobs</option>
          {jobs.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}
        </Select>
        <Select name="sort" defaultValue={filters.sort ?? ""} aria-label="Sort" className="border-transparent bg-surface-2 shadow-none">
          <option value="">Recently updated</option>
          <option value="score">Highest score</option>
          <option value="oldest">Oldest first</option>
        </Select>
        <Button type="submit" variant="primary">Filter</Button>
      </form>

      <div className="flex items-center gap-3 text-[13px] text-muted">
        <span>{rows.length} {rows.length === 1 ? "candidate" : "candidates"}</span>
        <Link href={`/recruit/candidates?${new URLSearchParams({ ...Object.fromEntries(params), flagged: filters.flagged ? "" : "1" })}`} className={filters.flagged ? "font-medium text-warn" : "hover:text-text"}>
          <AlertTriangle className="mr-1 inline size-3.5" />{filters.flagged ? "Showing flagged only" : "Show flagged only"}
        </Link>
      </div>

      <Card className="overflow-hidden">
        {rows.length === 0 ? (
          <Empty icon={<Users />} title="No candidates found">Try another filter, or share a job link to start receiving applications.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-[13.5px]">
              <thead className="border-b border-border bg-surface-2/60 text-[12px] text-muted">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Candidate</th>
                  <th className="px-3 py-2.5 font-medium">Stage</th>
                  <th className="px-3 py-2.5 text-center font-medium" title="Resume screening, out of 100">Resume</th>
                  <th className="px-3 py-2.5 text-center font-medium" title="Interview, out of 10">Interview</th>
                  <th className="px-3 py-2.5 text-center font-medium" title="Coding, out of 100">Coding</th>
                  <th className="px-3 py-2.5 text-center font-medium">Overall</th>
                  <th className="px-4 py-2.5 text-right font-medium">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <tr key={r.id} className="group transition hover:bg-surface-2/60">
                    <td className="px-4 py-3">
                      <Link href={`/recruit/candidates/${r.id}${blind ? "?blind=1" : ""}`} className="flex items-center gap-3">
                        <Avatar name={blind ? blindName(r.id) : r.name} />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 font-medium group-hover:text-accent">
                            {blind ? blindName(r.id) : r.name}
                            {r.flags.length > 0 && <AlertTriangle className="size-3.5 text-warn" aria-label="Flagged" />}
                          </div>
                          <div className="truncate text-[12.5px] text-muted">{r.jobTitle}</div>
                        </div>
                      </Link>
                    </td>
                    <td className="px-3 py-3"><Badge tone={STAGE_INFO[r.stage].tone} dot>{STAGE_INFO[r.stage].label}</Badge></td>
                    <td className="px-3 py-3 text-center"><ScoreChip value={r.screenScore} /></td>
                    <td className="px-3 py-3 text-center"><ScoreChip value={r.interviewScore} max={10} /></td>
                    <td className="px-3 py-3 text-center"><ScoreChip value={r.codingScore} /></td>
                    <td className="px-3 py-3 text-center"><ScoreChip value={r.overallScore} className="text-[13.5px]" /></td>
                    <td className="px-4 py-3 text-right text-[12.5px] text-muted">{timeAgo(r.updatedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
