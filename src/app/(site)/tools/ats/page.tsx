import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { aiConfigured } from "@/lib/server/ai";
import { listOpenJobs } from "@/lib/server/queries";
import { AtsChecker } from "./AtsChecker";

export const metadata: Metadata = { title: "ATS resume checker", description: "Score your resume the way applicant tracking systems read it, and get specific fixes." };

export default async function AtsPage() {
  const jobs = await listOpenJobs({}, 60);
  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6">
      <PageHeader
        eyebrow="Career tools"
        title="ATS resume checker"
        description="See how applicant tracking systems read your resume. Every point comes from a check you can see and fix, so the same resume always gets the same score, and 100 is reachable."
      />
      <AtsChecker jobs={jobs.map((j) => ({ slug: j.slug, label: `${j.title} · ${j.company}` }))} ai={aiConfigured()} />
    </div>
  );
}
