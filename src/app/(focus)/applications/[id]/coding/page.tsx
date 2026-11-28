import { eq } from "drizzle-orm";
import { CheckCircle2 } from "lucide-react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ButtonLink } from "@/components/ui";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/server/auth";
import { codingView, expireCodingIfOverdue } from "@/lib/server/codingFlow";
import { ownedApplication } from "@/lib/server/interviewFlow";
import { getProblem } from "@/lib/server/problems";
import { CodingLobby } from "./CodingLobby";
import { CodingRoom } from "./CodingRoom";

export const metadata: Metadata = { title: "Coding round" };

export default async function CodingPage({ params }: PageProps<"/applications/[id]/coding">) {
  const { id } = await params;
  const user = await requireUser(`/applications/${id}/coding`);
  const owned = await ownedApplication(user.id, id);
  if (!owned) notFound();
  const { app, job } = owned;
  let round = await db.query.codingRounds.findFirst({ where: eq(schema.codingRounds.applicationId, app.id) });
  if (round) round = await expireCodingIfOverdue(round, user.id);

  if (!round) {
    if (app.stage !== "coding") redirect(`/applications/${app.id}`);
    const problems = job.codingProblems.map(getProblem).filter((p) => p !== undefined);
    return <CodingLobby applicationId={app.id} job={{ title: job.title, company: job.company, minutes: job.codingMinutes }} problems={problems.map((p) => ({ title: p.title, difficulty: p.difficulty }))} />;
  }

  if (round.status !== "active") {
    return (
      <div className="mx-auto w-full max-w-lg px-4 py-20 text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-good-soft text-good"><CheckCircle2 className="size-7" /></span>
        <h1 className="mt-6 text-2xl font-semibold tracking-tight">{round.status === "completed" ? "Coding round submitted" : "Time's up. Your submissions are saved."}</h1>
        <p className="mt-2 text-muted">Thanks for your time. The hiring team will review your solutions and get back to you.</p>
        <ButtonLink href={`/applications/${app.id}`} variant="primary" className="mt-8">Back to my application</ButtonLink>
      </div>
    );
  }

  return <CodingRoom applicationId={app.id} initial={await codingView(round)} />;
}
