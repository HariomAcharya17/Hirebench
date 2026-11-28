import { and, eq } from "drizzle-orm";
import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CompanyMark } from "@/components/JobCard";
import { db, schema } from "@/db";
import { isStaff, requireUser } from "@/lib/server/auth";
import { getJobBySlug } from "@/lib/server/queries";
import { ApplyForm } from "./ApplyForm";

export const metadata: Metadata = { title: "Apply" };

export default async function ApplyPage({ params }: PageProps<"/jobs/[slug]/apply">) {
  const { slug } = await params;
  const user = await requireUser(`/jobs/${slug}/apply`);
  const job = await getJobBySlug(slug);
  if (!job || job.status !== "open") notFound();
  if (isStaff(user)) redirect(`/jobs/${slug}`);
  const existing = await db.query.applications.findFirst({
    where: and(eq(schema.applications.jobId, job.id), eq(schema.applications.userId, user.id)),
    columns: { id: true },
  });
  if (existing) redirect(`/applications/${existing.id}`);

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <Link href={`/jobs/${job.slug}`} className="inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-text">
        <ArrowLeft className="size-4" /> Back to the role
      </Link>
      <div className="mt-6 flex items-center gap-3">
        <CompanyMark name={job.company} />
        <div>
          <div className="text-[13px] text-muted">Applying to {job.company}</div>
          <h1 className="text-2xl font-semibold tracking-tight">{job.title}</h1>
        </div>
      </div>
      <ApplyForm jobId={job.id} name={user.name} skills={job.skills} />
    </div>
  );
}
