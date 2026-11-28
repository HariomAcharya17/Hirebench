import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { requireStaff } from "@/lib/server/auth";
import { PROBLEMS } from "@/lib/server/problems";
import { JobForm } from "../JobForm";

export const metadata: Metadata = { title: "New job" };

export default async function NewJob() {
  await requireStaff();
  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-8">
      <PageHeader title="New job" description="Describe the role and choose how candidates are assessed." />
      <JobForm problems={PROBLEMS.map(({ id, title, difficulty, topics }) => ({ id, title, difficulty, topics }))} />
    </div>
  );
}
