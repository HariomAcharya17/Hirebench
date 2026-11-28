import { and, asc, desc, eq } from "drizzle-orm";
import { AlertTriangle, ArrowLeft, Clipboard, Code2, FileText, Mail, Mic, Quote, ShieldAlert, Sparkles } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar, Badge, Callout, Card, ScoreRing, SectionTitle } from "@/components/ui";
import { ScoreChip } from "@/components/ScoreChip";
import { db, schema } from "@/db";
import { requireStaff } from "@/lib/server/auth";
import { ALLOWED_MOVES } from "@/lib/server/pipeline";
import { getProblem } from "@/lib/server/problems";
import { STAGE_INFO } from "@/lib/stages";
import { blindName, formatDateTime, isUuid, timeAgo } from "@/lib/text";
import type { IntegrityLog } from "@/lib/types";
import { CandidateActions, NoteForm, TurnScore } from "./Actions";

export const metadata: Metadata = { title: "Candidate" };

function recommendation(score: number | null) {
  if (score == null) return { label: "Not enough data", tone: "neutral" as const };
  if (score >= 80) return { label: "Strong match", tone: "good" as const };
  if (score >= 65) return { label: "Worth considering", tone: "accent" as const };
  if (score >= 50) return { label: "Mixed signals", tone: "warn" as const };
  return { label: "Weak match", tone: "bad" as const };
}

export default async function CandidatePage({ params, searchParams }: PageProps<"/recruit/candidates/[id]">) {
  const staff = await requireStaff();
  const { id } = await params;
  const blind = (await searchParams).blind === "1";
  if (!isUuid(id)) notFound();
  const app = await db.query.applications.findFirst({ where: eq(schema.applications.id, id) });
  if (!app) notFound();
  const [job, person, iv, round, events] = await Promise.all([
    db.query.jobs.findFirst({ where: eq(schema.jobs.id, app.jobId) }),
    db.query.users.findFirst({ where: eq(schema.users.id, app.userId), columns: { name: true, email: true, headline: true } }),
    db.query.interviews.findFirst({ where: eq(schema.interviews.applicationId, app.id) }),
    db.query.codingRounds.findFirst({ where: eq(schema.codingRounds.applicationId, app.id) }),
    db.query.events.findMany({ where: eq(schema.events.applicationId, app.id), orderBy: desc(schema.events.createdAt) }),
  ]);
  if (!job || !person) notFound();
  const turns = iv ? await db.query.interviewTurns.findMany({ where: eq(schema.interviewTurns.interviewId, iv.id), orderBy: asc(schema.interviewTurns.seq) }) : [];
  const submissions = round
    ? await db.query.submissions.findMany({ where: and(eq(schema.submissions.roundId, round.id), eq(schema.submissions.kind, "submit")), orderBy: desc(schema.submissions.createdAt) })
    : [];

  const name = blind ? blindName(app.id) : person.name;
  const s = app.screening;
  const rec = recommendation(app.overallScore);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-8">
      <Link href={`/recruit/candidates${blind ? "?blind=1" : ""}`} className="inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-text">
        <ArrowLeft className="size-4" /> Candidates
      </Link>

      {/* Header */}
      <div className="mt-5 flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex items-center gap-4">
          <Avatar name={name} className="size-14 text-lg" />
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold tracking-tight">{name}</h1>
            <div className="mt-0.5 text-[13.5px] text-muted">
              {job.title} · {job.company}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-[12.5px] text-muted">
              <Badge tone={STAGE_INFO[app.stage].tone} dot>{STAGE_INFO[app.stage].label}</Badge>
              {!blind && <span className="inline-flex items-center gap-1"><Mail className="size-3.5" />{person.email}</span>}
              <span>Applied {timeAgo(app.createdAt)}</span>
            </div>
          </div>
        </div>
        <CandidateActions applicationId={app.id} stage={app.stage} moves={ALLOWED_MOVES[app.stage]} hasCoding={job.codingProblems.length > 0} admin={staff.role === "admin"} />
      </div>

      {/* Scores */}
      <Card className="mt-6 grid gap-4 p-5 sm:grid-cols-[auto_1fr]">
        <div className="flex items-center gap-4 sm:border-r sm:border-border sm:pr-6">
          <ScoreRing value={app.overallScore} size={84} />
          <div>
            <div className="text-[12.5px] text-muted">Overall</div>
            <Badge tone={rec.tone} className="mt-1">{rec.label}</Badge>
            <div className="mt-1.5 max-w-44 text-[11.5px] leading-snug text-faint">Advisory only. Weighted 20% resume, 45% interview, 35% coding.</div>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: "Resume", value: app.screenScore, max: 100, sub: s ? `pass mark ${s.threshold}` : "", icon: FileText, href: "#resume" },
            { label: "Interview", value: app.interviewScore, max: 10, sub: iv ? (iv.status === "active" ? "in progress" : `pass mark ${job.interviewThreshold}`) : "not started", icon: Mic, href: "#interview" },
            { label: "Coding", value: app.codingScore, max: 100, sub: !job.codingProblems.length ? "no coding round" : round ? (round.status === "active" ? "in progress" : "hidden tests") : "not started", icon: Code2, href: "#coding" },
          ].map((x) => (
            <a key={x.label} href={x.href} className="flex items-center gap-3 rounded-xl p-2 transition hover:bg-surface-2">
              <ScoreRing value={x.value} max={x.max} size={56} />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[13px] font-medium"><x.icon className="size-3.5 text-muted" />{x.label}</div>
                <div className="truncate text-[11.5px] text-faint">{x.sub}</div>
              </div>
            </a>
          ))}
        </div>
      </Card>

      {app.flags.length > 0 && (
        <Callout tone="warn" icon={<ShieldAlert />} title="Needs a closer look" className="mt-4">
          <ul className="list-inside list-disc">{app.flags.map((f) => <li key={f}>{f}</li>)}</ul>
        </Callout>
      )}
      {app.decisionNote && <Callout className="mt-4" icon={<Clipboard />} title="Latest decision note">{app.decisionNote}</Callout>}

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_320px]">
        <div className="min-w-0 space-y-10">
          {/* Resume */}
          <section id="resume" className="scroll-mt-6">
            <SectionTitle>Resume screening</SectionTitle>
            {s ? (
              <Card className="space-y-5 p-5">
                <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-muted">
                  <Badge tone={s.method === "ai" ? "accent" : "neutral"}>{s.method === "ai" ? "AI rubric + skill match" : "Skill match only"}</Badge>
                  {s.aiScore != null && <span>AI rubric <ScoreChip value={s.aiScore} /></span>}
                  <span>Skill match <ScoreChip value={s.skillScore} /></span>
                </div>
                <p className="text-[14.5px] leading-relaxed">{s.summary}</p>
                {s.injection.length > 0 && (
                  <Callout tone="bad" icon={<AlertTriangle />} title="Text that looks like instructions to an AI">
                    {s.injection.map((x, i) => <div key={i} className="mt-1 font-mono text-[12px]">{x}</div>)}
                    <div className="mt-1.5">The AI score was not trusted. Review the resume yourself.</div>
                  </Callout>
                )}
                {s.strengths.length > 0 && (
                  <div>
                    <div className="mb-2 text-[12.5px] font-medium text-muted">Strengths, each verified against the resume</div>
                    <div className="space-y-2">
                      {s.strengths.map((st, i) => (
                        <div key={i} className="rounded-xl bg-surface-2 p-3">
                          <div className="text-[13.5px] font-medium">{st.point}</div>
                          <p className="mt-1 flex gap-1.5 text-[12.5px] text-muted italic"><Quote className="mt-0.5 size-3 shrink-0" />{st.evidence}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {s.gaps.length > 0 && (
                  <div>
                    <div className="mb-1.5 text-[12.5px] font-medium text-muted">Gaps</div>
                    <ul className="space-y-1 text-[13.5px]">{s.gaps.map((g, i) => <li key={i}>• {g}</li>)}</ul>
                  </div>
                )}
                <div>
                  <div className="mb-2 text-[12.5px] font-medium text-muted">Skills</div>
                  <div className="grid gap-1.5 sm:grid-cols-2">
                    {s.skills.map((k) => (
                      <div key={k.skill} className="rounded-lg border border-border px-3 py-2 text-[12.5px]" title={k.evidence}>
                        <div className="flex items-center justify-between">
                          <span className="font-medium">{k.skill}</span>
                          <span className={k.found ? "text-good" : "text-faint"}>{k.found ? "found" : "not found"}{!k.required && " · nice to have"}</span>
                        </div>
                        {k.evidence && <div className="mt-0.5 truncate text-faint">{k.evidence}</div>}
                      </div>
                    ))}
                  </div>
                </div>
                <details className="rounded-xl border border-border">
                  <summary className="cursor-pointer px-4 py-2.5 text-[13px] font-medium">
                    Full resume text{app.resumeFileName ? ` · ${app.resumeFileName}` : ""}
                  </summary>
                  <pre className="scroll-thin max-h-[480px] overflow-auto border-t border-border px-4 py-3 font-sans text-[13px] leading-relaxed whitespace-pre-wrap text-muted">{app.resumeText}</pre>
                </details>
              </Card>
            ) : (
              <Card className="p-5 text-[13.5px] text-muted">Screening hasn&apos;t run yet.</Card>
            )}
          </section>

          {/* Interview */}
          <section id="interview" className="scroll-mt-6">
            <SectionTitle>AI interview</SectionTitle>
            {!iv ? (
              <Card className="p-5 text-[13.5px] text-muted">The candidate hasn&apos;t started the interview.</Card>
            ) : (
              <div className="space-y-3">
                <Card className="p-5">
                  <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-muted">
                    <Badge tone={iv.status === "active" ? "accent" : iv.status === "completed" ? "good" : "warn"}>{iv.status}</Badge>
                    <Badge>{iv.mode === "ai" ? "AI planned & scored" : "Question bank, scored by people"}</Badge>
                    <span>Started {formatDateTime(iv.startedAt)}</span>
                    {iv.completedAt && <span>· {Math.max(1, Math.round((iv.completedAt.getTime() - iv.startedAt.getTime()) / 60000))} min</span>}
                  </div>
                  {iv.report && (
                    <div className="mt-4 space-y-3">
                      <p className="text-[14.5px] leading-relaxed">{iv.report.summary}</p>
                      <div className="grid gap-4 sm:grid-cols-2">
                        {iv.report.strengths.length > 0 && (
                          <div>
                            <div className="mb-1 text-[12.5px] font-medium text-good">Strengths</div>
                            <ul className="space-y-1 text-[13px]">{iv.report.strengths.map((x, i) => <li key={i}>• {x}</li>)}</ul>
                          </div>
                        )}
                        {iv.report.concerns.length > 0 && (
                          <div>
                            <div className="mb-1 text-[12.5px] font-medium text-warn">Concerns</div>
                            <ul className="space-y-1 text-[13px]">{iv.report.concerns.map((x, i) => <li key={i}>• {x}</li>)}</ul>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                  <Integrity log={iv.integrity} className="mt-4" />
                </Card>
                {turns.map((t) => {
                  const item = iv.plan[t.planIndex];
                  const e = t.evaluation;
                  return (
                    <Card key={t.id} className={t.kind !== "question" ? "ml-6 p-4" : "p-4"}>
                      <div className="flex items-start gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] text-muted">
                            <span className="font-mono">Q{t.planIndex + 1}{t.kind === "follow_up" ? " follow-up" : t.kind === "clarify" ? " explained / corrected" : t.kind === "aside" ? " candidate's question" : ""}</span>
                            {item && <Badge>{item.kind}</Badge>}
                            {item && <span className="truncate">{item.topic}</span>}
                            {t.source === "voice" && <Badge tone="accent"><Mic className="size-3" />voice</Badge>}
                            {e?.injection && <Badge tone="bad">tried to instruct AI</Badge>}
                          </div>
                          <div className="mt-1.5 text-[14px] font-medium">{t.question}</div>
                        </div>
                        <ScoreChip value={e?.score} max={10} className="text-[13.5px]" />
                      </div>
                      <p className="mt-2.5 rounded-xl bg-surface-2 p-3 text-[13.5px] leading-relaxed whitespace-pre-line">{t.answer ?? <span className="text-faint italic">Not answered</span>}</p>
                      {e && (e.note || e.covered.length > 0 || e.missed.length > 0) && (
                        <div className="mt-2.5 space-y-1.5 text-[12.5px]">
                          {e.note && <p className="text-muted"><Sparkles className="mr-1 inline size-3 text-accent" />{e.note}</p>}
                          <div className="flex flex-wrap gap-1">
                            {e.covered.map((c) => <Badge key={c} tone="good">✓ {c}</Badge>)}
                            {e.missed.map((c) => <Badge key={c}>✗ {c}</Badge>)}
                          </div>
                        </div>
                      )}
                      {item && t.kind === "question" && (
                        <details className="mt-2 text-[12px] text-faint">
                          <summary className="cursor-pointer">Rubric</summary>
                          <ul className="mt-1 space-y-0.5 pl-3">{item.rubric.map((r) => <li key={r}>• {r}</li>)}</ul>
                        </details>
                      )}
                      {t.answer && iv.status !== "active" && <TurnScore turnId={t.id} current={e?.score ?? null} />}
                    </Card>
                  );
                })}
              </div>
            )}
          </section>

          {/* Coding */}
          <section id="coding" className="scroll-mt-6">
            <SectionTitle>Coding round</SectionTitle>
            {!job.codingProblems.length ? (
              <Card className="p-5 text-[13.5px] text-muted">This role has no coding round.</Card>
            ) : !round ? (
              <Card className="p-5 text-[13.5px] text-muted">The candidate hasn&apos;t started the coding round.</Card>
            ) : (
              <div className="space-y-3">
                <Card className="p-4">
                  <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-muted">
                    <Badge tone={round.status === "active" ? "accent" : "good"}>{round.status}</Badge>
                    <span>Started {formatDateTime(round.startedAt)}</span>
                    {round.completedAt && <span>· {Math.max(1, Math.round((round.completedAt.getTime() - round.startedAt.getTime()) / 60000))} min</span>}
                  </div>
                  <Integrity log={round.integrity} className="mt-3" />
                </Card>
                {round.problems.map((pid) => {
                  const p = getProblem(pid);
                  const subs = submissions.filter((x) => x.problemId === pid);
                  const best = [...subs].sort((a, b) => b.passed / b.total - a.passed / a.total)[0];
                  return (
                    <Card key={pid} className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="font-medium">{p?.title ?? pid}</div>
                          <div className="text-[12.5px] text-muted">{subs.length} submissions{best ? ` · best in ${best.language}` : ""}</div>
                        </div>
                        {best ? <Badge tone={best.passed === best.total ? "good" : best.passed / best.total >= 0.5 ? "warn" : "bad"}>{best.passed}/{best.total} tests</Badge> : <Badge>No submission</Badge>}
                      </div>
                      {best && (
                        <details className="mt-3 rounded-xl border border-border">
                          <summary className="cursor-pointer px-3 py-2 text-[12.5px] font-medium">Best solution</summary>
                          <pre className="scroll-thin max-h-96 overflow-auto border-t border-border bg-surface-2 p-3 font-mono text-[12px] leading-relaxed">{best.code}</pre>
                          <div className="flex flex-wrap gap-1 border-t border-border p-3">
                            {best.result.tests.map((t) => (
                              <span key={t.index} className={`rounded px-1.5 py-0.5 text-[11px] ${t.passed ? "bg-good-soft text-good" : "bg-bad-soft text-bad"}`} title={t.error}>
                                {t.hidden ? "H" : "E"}{t.index + 1}{!t.passed && ` ${t.error ?? ""}`}
                              </span>
                            ))}
                          </div>
                        </details>
                      )}
                    </Card>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Timeline */}
        <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
          <SectionTitle>Notes & timeline</SectionTitle>
          <NoteForm applicationId={app.id} />
          <Card className="scroll-thin max-h-[640px] overflow-y-auto p-4">
            <ol className="space-y-3.5">
              {events.map((e) => (
                <li key={e.id} className="text-[13px]">
                  <div className="flex items-center gap-1.5">
                    <span className={`size-1.5 rounded-full ${e.type === "note" ? "bg-warn" : e.visibility === "candidate" ? "bg-good" : "bg-accent"}`} />
                    <span className="text-[11.5px] text-faint">{timeAgo(e.createdAt)} · {e.visibility === "candidate" ? "visible to candidate" : e.type === "note" ? "note" : "internal"}</span>
                  </div>
                  <p className="mt-0.5 pl-3 leading-relaxed">{e.message}</p>
                </li>
              ))}
            </ol>
          </Card>
        </aside>
      </div>
    </div>
  );
}

function Integrity({ log, className }: { log: IntegrityLog; className?: string }) {
  const tab = log.tabSwitches ?? 0;
  const pastes = log.pastes ?? 0;
  const away = Math.round((log.focusLostMs ?? 0) / 1000);
  const tone = tab > 5 || (log.pastedChars ?? 0) > 400 ? "warn" : "neutral";
  return (
    <div className={`flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] ${tone === "warn" ? "text-warn" : "text-muted"} ${className ?? ""}`}>
      <span>Left the tab {tab}×{away ? ` (${away < 120 ? `${away}s` : `${Math.round(away / 60)} min`} away)` : ""}</span>
      <span>Pasted {pastes}× ({(log.pastedChars ?? 0).toLocaleString()} characters)</span>
      <span className="text-faint">Signals only, not proof of misconduct.</span>
    </div>
  );
}
