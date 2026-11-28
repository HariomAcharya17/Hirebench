"use client";

import { AlertCircle, CheckCircle2, Clock, Flag, Lock, Play, RotateCcw, Send, XCircle } from "lucide-react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { endCoding, reportCodingIntegrity, runSolution, saveCodeDraft } from "@/app/actions/coding";
import { mmss, useCountdown, useIntegrity } from "@/components/hooks";
import { Badge, Button, Callout, cn, Select } from "@/components/ui";
import type { CodingView } from "@/lib/server/codingFlow";
import type { CodingResult } from "@/lib/types";

const CodeEditor = dynamic(() => import("@/components/CodeEditor").then((m) => m.CodeEditor), {
  ssr: false,
  loading: () => <div className="grid h-full place-items-center text-[13px] text-faint">Loading editor…</div>,
});

type Lang = "javascript" | "python";

export function CodingRoom({ applicationId, initial }: { applicationId: string; initial: CodingView }) {
  const router = useRouter();
  const [view, setView] = useState(initial);
  const [active, setActive] = useState(initial.problems[0]!.id);
  const [code, setCode] = useState<Record<string, { language: Lang; code: string }>>(() =>
    Object.fromEntries(
      initial.problems.map((p) => {
        const d = initial.drafts[p.id];
        const language = (d?.language === "python" ? "python" : "javascript") as Lang;
        return [p.id, { language, code: d?.code ?? p.starter[language] }];
      }),
    ),
  );
  const [results, setResults] = useState<Record<string, { kind: "run" | "submit"; result: CodingResult }>>({});
  const [busy, setBusy] = useState<"run" | "submit" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const left = useCountdown(view.deadlineAt, view.serverNow);
  const problem = view.problems.find((p) => p.id === active)!;
  const current = code[active]!;

  useIntegrity((d) => void reportCodingIntegrity(view.roundId, d));

  // Autosave the draft two seconds after typing stops.
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const setCurrent = (patch: Partial<{ language: Lang; code: string }>) => {
    setCode((c) => {
      const next = { ...c, [active]: { ...c[active]!, ...patch } };
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => void saveCodeDraft({ roundId: view.roundId, problemId: active, ...next[active]! }), 2000);
      return next;
    });
  };

  useEffect(() => {
    if (left === 0) {
      const t = setTimeout(() => router.refresh(), 16000);
      return () => clearTimeout(t);
    }
  }, [left, router]);

  const run = useCallback(
    async (kind: "run" | "submit") => {
      setBusy(kind);
      setError(null);
      const r = await runSolution({ roundId: view.roundId, problemId: active, language: current.language, code: current.code, kind });
      setBusy(null);
      if (!r.ok) return setError(r.error);
      setResults((x) => ({ ...x, [active]: { kind, result: r.data } }));
      if (kind === "submit") {
        setView((v) => ({
          ...v,
          problems: v.problems.map((p) =>
            p.id !== active
              ? p
              : {
                  ...p,
                  submitsLeft: p.submitsLeft - 1,
                  best: !p.best || r.data.passed / r.data.total > p.best.passed / p.best.total ? { passed: r.data.passed, total: r.data.total } : p.best,
                },
          ),
        }));
        if (r.data.passed === r.data.total) toast.success(`All ${r.data.total} tests passed`);
      }
    },
    [view.roundId, active, current],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "'") {
        e.preventDefault();
        if (!busy) void run("run");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [run, busy]);

  const finish = async () => {
    const r = await endCoding(view.roundId);
    if (!r.ok) return setError(r.error);
    router.refresh();
  };

  const res = results[active];
  const lowTime = left <= 300;
  const solvedCount = useMemo(() => view.problems.filter((p) => p.best && p.best.passed === p.best.total).length, [view.problems]);

  return (
    <div className="flex flex-1 flex-col lg:h-[calc(100dvh-3.5rem)]">
      {/* Top bar */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border bg-surface px-3 py-2 sm:px-4">
        <div className="flex gap-1 overflow-x-auto" role="tablist">
          {view.problems.map((p, i) => (
            <button
              key={p.id}
              role="tab"
              aria-selected={p.id === active}
              onClick={() => setActive(p.id)}
              className={cn("flex items-center gap-2 rounded-lg px-3 py-1.5 text-[13px] whitespace-nowrap transition", p.id === active ? "bg-accent-soft font-medium text-accent-text" : "text-muted hover:bg-surface-2 hover:text-text")}
            >
              {p.best?.passed === p.best?.total && p.best ? <CheckCircle2 className="size-3.5 text-good" /> : <span className="font-mono text-[11px] text-faint">{i + 1}</span>}
              {p.title}
            </button>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-2">
          <span className="hidden text-[12.5px] text-muted sm:inline">{solvedCount}/{view.problems.length} solved</span>
          <div className={cn("flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[13px] tabular-nums", lowTime ? "border-bad/30 bg-bad-soft text-bad" : "border-border text-muted")} title="Time left">
            <Clock className="size-3.5" /> {mmss(left)}
          </div>
          {confirmEnd ? (
            <div className="flex items-center gap-1.5">
              <Button size="sm" variant="danger" onClick={finish}>Yes, finish</Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirmEnd(false)}>Cancel</Button>
            </div>
          ) : (
            <Button size="sm" icon={<Flag />} onClick={() => setConfirmEnd(true)}>Finish round</Button>
          )}
        </div>
      </div>

      <div className="grid min-h-0 flex-1 lg:grid-cols-[minmax(340px,0.9fr)_1.1fr]">
        {/* Problem */}
        <section className="scroll-thin min-h-0 overflow-y-auto border-b border-border p-5 lg:border-r lg:border-b-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold tracking-tight">{problem.title}</h1>
            <Badge tone={problem.difficulty === "Easy" ? "good" : "warn"}>{problem.difficulty}</Badge>
            {problem.topics.map((t) => <Badge key={t}>{t}</Badge>)}
          </div>
          <div className="mt-4 space-y-3 text-[14.5px] leading-relaxed">
            {problem.statement.map((s, i) => <p key={i}><Inline text={s} /></p>)}
          </div>
          <h2 className="mt-6 text-[13px] font-semibold text-muted">Examples</h2>
          <div className="mt-2 space-y-2">
            {problem.samples.map((s, i) => (
              <div key={i} className="rounded-xl bg-surface-2 p-3 font-mono text-[12.5px] leading-relaxed">
                <div><span className="text-faint">Input: </span>{s.input}</div>
                <div><span className="text-faint">Output: </span>{s.expected}</div>
              </div>
            ))}
          </div>
          <h2 className="mt-6 text-[13px] font-semibold text-muted">Constraints</h2>
          <ul className="mt-2 space-y-1 text-[13.5px] text-muted">{problem.constraints.map((c) => <li key={c}>• {c}</li>)}</ul>
          <div className="mt-6 flex items-center gap-2 rounded-xl border border-border p-3 text-[12.5px] text-muted">
            <Lock className="size-4 shrink-0" /> {problem.hiddenCount} hidden tests run on submit. {problem.submitsLeft} submissions left.
            {problem.best && <span className="ml-auto font-medium text-text">Best: {problem.best.passed}/{problem.best.total}</span>}
          </div>
        </section>

        {/* Editor and results */}
        <section className="flex min-h-[560px] flex-col lg:min-h-0">
          <div className="flex items-center gap-2 border-b border-border px-3 py-2">
            <Select
              value={current.language}
              onChange={(e) => {
                const language = e.target.value as Lang;
                const untouched = current.code.trim() === problem.starter[current.language].trim();
                setCurrent({ language, code: untouched ? problem.starter[language] : current.code });
              }}
              className="h-8 w-36 text-[13px]"
              aria-label="Language"
            >
              <option value="javascript">JavaScript</option>
              <option value="python">Python 3</option>
            </Select>
            <button type="button" onClick={() => setCurrent({ code: problem.starter[current.language] })} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[12.5px] text-muted hover:bg-surface-2 hover:text-text" title="Reset to starter code">
              <RotateCcw className="size-3.5" /> Reset
            </button>
            <div className="ml-auto flex gap-2">
              <Button size="sm" icon={<Play />} onClick={() => run("run")} loading={busy === "run"} disabled={!!busy} title="Run examples (Ctrl/⌘ + ')">Run</Button>
              <Button size="sm" variant="primary" icon={<Send />} onClick={() => run("submit")} loading={busy === "submit"} disabled={!!busy || problem.submitsLeft <= 0}>Submit</Button>
            </div>
          </div>
          <div className="min-h-[320px] flex-1 overflow-hidden">
            <CodeEditor key={`${active}-${current.language}`} value={current.code} language={current.language} onChange={(v) => setCurrent({ code: v })} />
          </div>
          <div className="scroll-thin max-h-[42%] min-h-[140px] overflow-y-auto border-t border-border bg-surface-2/50 p-3">
            {error && <Callout tone="bad" icon={<AlertCircle />} className="mb-2">{error}</Callout>}
            {busy ? (
              <div className="text-[13px] text-muted">{busy === "run" ? "Running examples…" : "Running all tests…"} {current.language === "python" && "Python takes a second to start."}</div>
            ) : res ? (
              <Results kind={res.kind} result={res.result} />
            ) : (
              <div className="text-[13px] text-faint">Run your code to see results here.</div>
            )}
          </div>
        </section>
      </div>
      <span className="sr-only">Application {applicationId}</span>
    </div>
  );
}

function Inline({ text }: { text: string }) {
  return (
    <>
      {text.split(/(`[^`]+`)/).map((part, i) =>
        part.startsWith("`") ? <code key={i} className="rounded bg-surface-2 px-1 py-0.5 font-mono text-[0.9em]">{part.slice(1, -1)}</code> : part,
      )}
    </>
  );
}

function Results({ kind, result }: { kind: "run" | "submit"; result: CodingResult }) {
  const all = result.passed === result.total && result.total > 0;
  const samples = result.tests.filter((t) => !t.hidden);
  const hidden = result.tests.filter((t) => t.hidden);
  return (
    <div className="space-y-2.5 text-[13px]">
      <div className={cn("flex items-center gap-2 font-medium", all ? "text-good" : "text-bad")}>
        {all ? <CheckCircle2 className="size-4" /> : <XCircle className="size-4" />}
        {kind === "run" ? "Examples" : "Submission"}: {result.passed}/{result.total} passed
      </div>
      {result.fatal && <pre className="rounded-lg bg-bad-soft p-2.5 font-mono text-[12px] whitespace-pre-wrap text-bad">{result.fatal}</pre>}
      {samples.map((t) => (
        <details key={t.index} open={!t.passed} className="rounded-lg border border-border bg-surface">
          <summary className={cn("cursor-pointer px-3 py-2 font-medium", t.passed ? "text-good" : "text-bad")}>
            Example {t.index + 1}: {t.passed ? "passed" : t.error}
            {t.ms != null && <span className="ml-2 font-normal text-faint">{t.ms} ms</span>}
          </summary>
          <div className="space-y-1 border-t border-border px-3 py-2 font-mono text-[12px]">
            <div><span className="text-faint">Input </span>{t.input}</div>
            <div><span className="text-faint">Expected </span>{t.expected}</div>
            {t.actual !== undefined && <div><span className="text-faint">Got </span>{t.actual}</div>}
            {t.error && t.error !== "Wrong answer" && <pre className="whitespace-pre-wrap text-bad">{t.error}</pre>}
            {t.logs && <pre className="mt-1 rounded bg-surface-2 p-2 whitespace-pre-wrap text-muted">{t.logs}</pre>}
          </div>
        </details>
      ))}
      {hidden.length > 0 && (
        <div>
          <div className="mb-1.5 text-faint">Hidden tests</div>
          <div className="flex flex-wrap gap-1.5">
            {hidden.map((t) => (
              <span key={t.index} title={t.passed ? "Passed" : t.error} className={cn("inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11.5px]", t.passed ? "bg-good-soft text-good" : "bg-bad-soft text-bad")}>
                {t.passed ? <CheckCircle2 className="size-3" /> : <XCircle className="size-3" />}#{t.index - samples.length + 1}{!t.passed && ` · ${t.error}`}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
