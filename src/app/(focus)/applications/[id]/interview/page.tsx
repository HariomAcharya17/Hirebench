import { eq } from "drizzle-orm";
import { CheckCircle2, Clock } from "lucide-react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ButtonLink, Card } from "@/components/ui";
import { db, schema } from "@/db";
import { aiConfigured } from "@/lib/server/ai";
import { requireUser } from "@/lib/server/auth";
import { expireIfOverdue, ownedApplication, viewOf } from "@/lib/server/interviewFlow";
import { InterviewRoom } from "./InterviewRoom";
import { Lobby } from "./Lobby";

export const metadata: Metadata = { title: "AI interview" };

export default async function InterviewPage({ params }: PageProps<"/applications/[id]/interview">) {
  const { id } = await params;
  const user = await requireUser(`/applications/${id}/interview`);
  const owned = await ownedApplication(user.id, id);
  if (!owned) notFound();
  const { app, job } = owned;
  let iv = await db.query.interviews.findFirst({ where: eq(schema.interviews.applicationId, app.id) });
  if (iv) iv = await expireIfOverdue(iv, job, app, user);

  if (!iv) {
    if (app.stage !== "interview") redirect(`/applications/${app.id}`);
    return <Lobby applicationId={app.id} job={{ title: job.title, company: job.company, questions: job.interviewQuestions, minutes: job.interviewMinutes }} voice={aiConfigured()} />;
  }

  if (iv.status !== "active") {
    return (
      <div className="mx-auto w-full max-w-lg px-4 py-20 text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-good-soft text-good">{iv.status === "completed" ? <CheckCircle2 className="size-7" /> : <Clock className="size-7" />}</span>
        <h1 className="mt-6 text-2xl font-semibold tracking-tight">{iv.status === "completed" ? "Interview complete. Thank you!" : "Time's up. Your answers are saved."}</h1>
        <p className="mt-2 text-muted">The hiring team will review your answers. We&apos;ll email you about the next step, and you can follow progress on your application page.</p>
        <Card className="mt-8 p-4 text-left text-[13.5px] text-muted">You can close this page. There&apos;s nothing else you need to do for the interview.</Card>
        <ButtonLink href={`/applications/${app.id}`} variant="primary" className="mt-6">Back to my application</ButtonLink>
      </div>
    );
  }

  return <InterviewRoom applicationId={app.id} interviewId={iv.id} initial={await viewOf(iv)} job={{ title: job.title, company: job.company }} voice={aiConfigured()} candidate={user.name} />;
}
