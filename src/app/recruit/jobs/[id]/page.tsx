import { eq } from "drizzle-orm";
import { ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ButtonLink, PageHeader } from "@/components/ui";
import { db, schema } from "@/db";
import { requireStaff } from "@/lib/server/auth";
import { PROBLEMS } from "@/lib/server/problems";
import { JobForm } from "../JobForm";

export const metadata: Metadata = { title: "Edit job" };

export default async function EditJob({ params }: PageProps<"/recruit/jobs/[id]">) {
  await requireStaff();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const job = await db.query.jobs.findFirst({ where: eq(schema.jobs.id, id) });
  if (!job) notFound();
  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-8">
      <PageHeader title={job.title} eyebrow="Edit job" description="Changes apply to new candidates. Interviews already in progress keep their questions." actions={<ButtonLink href={`/jobs/${job.slug}`} target="_blank" icon={<ExternalLink />}>Public page</ButtonLink>} />
      <JobForm job={job} problems={PROBLEMS.map(({ id, title, difficulty, topics }) => ({ id, title, difficulty, topics }))} />
    </div>
  );
}
