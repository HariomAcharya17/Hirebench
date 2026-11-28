import { Briefcase, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { LEVEL_LABEL, MODE_LABEL } from "@/components/JobCard";
import { Badge, ButtonLink, Callout, Card, Empty, PageHeader } from "@/components/ui";
import { requireStaff } from "@/lib/server/auth";
import { jobsWithCounts } from "@/lib/server/recruitQueries";
import { timeAgo } from "@/lib/text";
import { JobRowActions } from "./JobRowActions";

export const metadata: Metadata = { title: "Jobs" };

export default async function JobsAdmin({ searchParams }: PageProps<"/recruit/jobs">) {
  const user = await requireStaff();
  const saved = (await searchParams).saved === "1";
  const rows = await jobsWithCounts();
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-8">
      <PageHeader title="Jobs" description="Create, edit, publish and close roles. Drafts are only visible to your team." actions={<ButtonLink href="/recruit/jobs/new" variant="primary" icon={<Plus />}>New job</ButtonLink>} />
      {saved && <Callout tone="good">Job saved.</Callout>}
      <Card className="overflow-hidden">
        {rows.length === 0 ? (
          <Empty icon={<Briefcase />} title="No jobs yet" action={<ButtonLink href="/recruit/jobs/new" variant="primary">Create your first job</ButtonLink>}>Add a role to start receiving applications.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-[13.5px]">
              <thead className="border-b border-border bg-surface-2/60 text-[12px] text-muted">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Role</th>
                  <th className="px-3 py-2.5 font-medium">Status</th>
                  <th className="px-3 py-2.5 font-medium">Applicants</th>
                  <th className="px-3 py-2.5 font-medium">Rounds</th>
                  <th className="px-3 py-2.5 font-medium">Created</th>
                  <th className="px-4 py-2.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map(({ job, applicants, inReview }) => (
                  <tr key={job.id} className="hover:bg-surface-2/50">
                    <td className="px-4 py-3">
                      <Link href={`/recruit/jobs/${job.id}`} className="font-medium hover:text-accent">{job.title}</Link>
                      <div className="text-[12.5px] text-muted">{job.company} · {job.location} · {MODE_LABEL[job.workMode]} · {LEVEL_LABEL[job.level]}</div>
                    </td>
                    <td className="px-3 py-3"><Badge tone={job.status === "open" ? "good" : job.status === "draft" ? "neutral" : "warn"} dot>{job.status === "open" ? "Open" : job.status === "draft" ? "Draft" : "Closed"}</Badge></td>
                    <td className="px-3 py-3">
                      <Link href={`/recruit/candidates?job=${job.id}`} className="hover:text-accent">{applicants}</Link>
                      {inReview > 0 && <span className="ml-1.5 text-[12px] text-warn">{inReview} to review</span>}
                    </td>
                    <td className="px-3 py-3 text-[12.5px] text-muted">Resume · Interview{job.codingProblems.length ? ` · Coding (${job.codingProblems.length})` : ""}</td>
                    <td className="px-3 py-3 text-[12.5px] text-muted">{timeAgo(job.createdAt)}</td>
                    <td className="px-4 py-3"><JobRowActions id={job.id} slug={job.slug} status={job.status} applicants={applicants} admin={user.role === "admin"} /></td>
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
