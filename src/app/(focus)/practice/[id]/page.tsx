import { ArrowLeft, CheckCircle2, Lightbulb, RotateCcw, TrendingUp, XCircle } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InterviewRoom } from "@/app/(focus)/applications/[id]/interview/InterviewRoom";
import { Badge, ButtonLink, Card, cn, ScoreRing } from "@/components/ui";
import { aiConfigured } from "@/lib/server/ai";
import { requireUser } from "@/lib/server/auth";
import { expirePracticeIfOverdue, ownedPractice, practiceView } from "@/lib/server/practice";
import { EndPracticeButton } from "./EndPracticeButton";

export const metadata: Metadata = { title: "Mock interview" };

const tone = (s: number | null) => (s == null ? "neutral" : s >= 7 ? "good" : s >= 5 ? "warn" : "bad");

export default async function PracticeSessionPage({ params }: PageProps<"/practice/[id]">) {
  const { id } = await params;
  const user = await requireUser(`/practice/${id}`);
  let s = await ownedPractice(user.id, id);
  if (!s) notFound();
  s = await expirePracticeIfOverdue(s);

  if (s.status === "active") {
    return (
      <InterviewRoom
        practice
        interviewId={s.id}
        initial={await practiceView(s)}
        job={{ title: s.roleTitle, company: "Practice" }}
        whisper={aiConfigured()}
        candidate={user.name}
        headerAction={<EndPracticeButton id={s.id} />}
      />
    );
  }

  const r = s.report;
  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6">
      <ButtonLink href="/practice" variant="ghost" size="sm" icon={<ArrowLeft />} className="-ml-3">Mock interviews</ButtonLink>
      <div className="mt-4 flex flex-col gap-6 sm:flex-row sm:items-center">
        <ScoreRing value={r?.score ?? null} max={10} size={96} />
        <div className="min-w-0 flex-1">
          <div className="text-[13px] text-muted capitalize">{s.level} level · {s.status === "expired" ? "Time ran out" : "Completed"}</div>
          <h1 className="font-display text-[34px] leading-tight tracking-tight">{s.roleTitle}: your feedback</h1>
          {r && <p className="mt-2 text-[15px] leading-relaxed text-muted">{r.summary}</p>}
        </div>
      </div>

      {!r ? (
        <Card className="mt-8 p-6 text-muted">The report is still being prepared. Reload in a few seconds.</Card>
      ) : (
        <>
          {(r.strengths.length > 0 || r.improvements.length > 0) && (
            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              {r.strengths.length > 0 && (
                <Card className="p-5">
                  <div className="flex items-center gap-2 text-[14px] font-semibold"><CheckCircle2 className="size-4 text-good" /> What went well</div>
                  <ul className="mt-3 space-y-2 text-[14px] leading-relaxed">{r.strengths.map((x) => <li key={x}>{x}</li>)}</ul>
                </Card>
              )}
              {r.improvements.length > 0 && (
                <Card className="p-5">
                  <div className="flex items-center gap-2 text-[14px] font-semibold"><TrendingUp className="size-4 text-highlight" /> Work on next</div>
                  <ul className="mt-3 space-y-2 text-[14px] leading-relaxed">{r.improvements.map((x) => <li key={x}>{x}</li>)}</ul>
                </Card>
              )}
            </div>
          )}

          <h2 className="mt-10 mb-3 text-[12px] font-semibold tracking-[0.08em] text-muted uppercase">Question by question</h2>
          <div className="space-y-3">
            {r.perQuestion.map((q, i) => (
              <details key={i} className="group rounded-xl border border-border bg-surface" open={i === 0}>
                <summary className="flex cursor-pointer list-none items-start gap-3 p-4">
                  <span className="font-display text-[22px] leading-none text-highlight">{String(i + 1).padStart(2, "0")}</span>
                  <div className="min-w-0 flex-1">
                    <div className="text-[14px] font-medium">{q.topic}</div>
                    <div className="mt-0.5 text-[13px] text-muted">{q.question}</div>
                  </div>
                  <Badge tone={tone(q.score)}>{q.score == null ? (q.answer ? "Self-review" : "Skipped") : `${q.score}/10`}</Badge>
                </summary>
                <div className="space-y-4 border-t border-border p-4 text-[13.5px] leading-relaxed">
                  <div>
                    <div className="text-[12px] font-medium text-faint">Your answer</div>
                    <p className={cn("mt-1 whitespace-pre-line", !q.answer && "text-faint italic")}>{q.answer ?? "Not answered"}</p>
                  </div>
                  {q.covered.length > 0 && (
                    <div>
                      <div className="text-[12px] font-medium text-faint">You covered</div>
                      <ul className="mt-1 space-y-1">{q.covered.map((c) => <li key={c} className="flex gap-2"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-good" />{c}</li>)}</ul>
                    </div>
                  )}
                  {q.missed.length > 0 && (
                    <div>
                      <div className="text-[12px] font-medium text-faint">{q.score == null ? "A strong answer covers" : "A stronger answer would add"}</div>
                      <ul className="mt-1 space-y-1">{q.missed.map((c) => <li key={c} className="flex gap-2"><XCircle className="mt-0.5 size-4 shrink-0 text-faint" />{c}</li>)}</ul>
                    </div>
                  )}
                  {q.tip && <div className="flex gap-2 rounded-lg bg-surface-2 p-3"><Lightbulb className="mt-0.5 size-4 shrink-0 text-highlight" /><span>{q.tip}</span></div>}
                </div>
              </details>
            ))}
          </div>
        </>
      )}

      <div className="mt-10 flex flex-wrap gap-3">
        <ButtonLink href="/practice" variant="primary" icon={<RotateCcw />}>Practise again</ButtonLink>
        <ButtonLink href="/jobs" variant="secondary">Browse jobs</ButtonLink>
      </div>
    </div>
  );
}
