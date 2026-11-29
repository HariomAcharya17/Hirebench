"use client";

import { AlertCircle, ArrowRight, Check, CheckCircle2, ClipboardCopy, FileText, Lightbulb, Sparkles, Upload, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { checkAts, type AtsResponse } from "@/app/actions/ats";
import { Badge, Button, Callout, Card, cn, Field, Progress, ScoreRing, Select, Textarea } from "@/components/ui";
import { PRACTICE_ROLES } from "@/lib/practiceRoles";

type Target = "role" | "job" | "jd";
const ACCEPT = ".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain";
export const IMPORT_KEY = "hb-resume-import";

export function AtsChecker({ jobs, ai }: { jobs: { slug: string; label: string }[]; ai: boolean }) {
  const router = useRouter();
  const [target, setTarget] = useState<Target>("role");
  const [paste, setPaste] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [drag, setDrag] = useState(false);
  const [res, setRes] = useState<AtsResponse | null>(null);
  const [pending, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const results = useRef<HTMLDivElement>(null);

  const pick = (f?: File) => {
    if (!f) return;
    if (f.size > 5 * 1024 * 1024) return toast.error("Resumes can be up to 5 MB.");
    setFile(f);
  };

  const submit = (form: FormData) =>
    start(async () => {
      if (!paste && file) form.set("resume", file);
      if (target !== "role") form.delete("roleKey");
      if (target !== "job") form.delete("jobSlug");
      if (target !== "jd") form.delete("jobDescription");
      const r = await checkAts(form);
      setRes(r);
      if (r.ok) requestAnimationFrame(() => results.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    });

  const openInBuilder = () => {
    if (!res?.ok) return;
    try {
      sessionStorage.setItem(IMPORT_KEY, res.text);
    } catch {
      /* storage unavailable: the builder starts empty */
    }
    router.push("/tools/resume?import=1");
  };

  const tab = (t: Target, label: string) => (
    <button type="button" onClick={() => setTarget(t)} className={cn("rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors", target === t ? "bg-surface text-text shadow-card" : "text-muted hover:text-text")} aria-pressed={target === t}>
      {label}
    </button>
  );

  return (
    <div className="space-y-8">
      <form action={submit} className="grid gap-5 lg:grid-cols-2">
        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <div className="text-[14px] font-semibold">1. Your resume</div>
            <button type="button" onClick={() => setPaste((p) => !p)} className="text-[13px] text-muted underline-offset-2 hover:text-text hover:underline">{paste ? "Upload a file instead" : "Paste text instead"}</button>
          </div>
          {paste ? (
            <Textarea name="resumeText" rows={11} className="mt-4" placeholder="Paste your full resume here" maxLength={20000} />
          ) : (
            <label
              onDragOver={(e) => {
                e.preventDefault();
                setDrag(true);
              }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDrag(false);
                pick(e.dataTransfer.files[0]);
              }}
              className={cn("mt-4 flex min-h-56 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors", drag ? "border-highlight bg-highlight/5" : file ? "border-good/40 bg-good-soft/40" : "border-border-strong hover:border-text/40 hover:bg-surface-2/50")}
            >
              <input ref={input} type="file" accept={ACCEPT} className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
              {file ? (
                <div className="flex items-center gap-3 text-left">
                  <FileText className="size-6 text-good" />
                  <div className="min-w-0">
                    <div className="truncate font-medium">{file.name}</div>
                    <div className="text-[12.5px] text-muted">{(file.size / 1024).toFixed(0)} KB</div>
                  </div>
                  <button type="button" aria-label="Remove file" onClick={(e) => { e.preventDefault(); setFile(null); if (input.current) input.current.value = ""; }} className="grid size-8 place-items-center rounded-md text-muted hover:bg-surface-2"><X className="size-4" /></button>
                </div>
              ) : (
                <>
                  <Upload className="size-6 text-muted" />
                  <div className="mt-3 font-medium">Drop your resume here, or click to browse</div>
                  <div className="mt-1 text-[13px] text-muted">PDF, Word (.docx) or text · up to 5 MB</div>
                </>
              )}
            </label>
          )}
        </Card>

        <Card className="flex flex-col p-5 sm:p-6">
          <div className="text-[14px] font-semibold">2. Compare against</div>
          <div className="mt-4 inline-flex w-fit gap-1 rounded-lg bg-surface-2 p-1">
            {tab("role", "A role")}
            {jobs.length > 0 && tab("job", "An open job")}
            {tab("jd", "Job description")}
          </div>
          <div className="mt-4 flex-1">
            {target === "role" && (
              <Field label="Target role" htmlFor="role">
                <Select id="role" name="roleKey" defaultValue="full-stack">
                  {PRACTICE_ROLES.map((r) => <option key={r.key} value={r.key}>{r.title}</option>)}
                </Select>
              </Field>
            )}
            {target === "job" && (
              <Field label="Open job on Hirebench" htmlFor="job">
                <Select id="job" name="jobSlug" defaultValue={jobs[0]?.slug}>
                  {jobs.map((j) => <option key={j.slug} value={j.slug}>{j.label}</option>)}
                </Select>
              </Field>
            )}
            {target === "jd" && (
              <Field label="Job description" htmlFor="jd" hint="Paste the whole posting for the most accurate keyword match.">
                <Textarea id="jd" name="jobDescription" rows={7} placeholder="Paste the job description" maxLength={12000} />
              </Field>
            )}
          </div>
          <Button type="submit" variant="primary" size="lg" className="mt-5 w-full" loading={pending} disabled={!paste && !file}>
            {pending ? "Checking your resume…" : "Check my resume"}
          </Button>
          {!ai && <p className="mt-3 text-[12.5px] text-faint">AI rewrite suggestions are off on this site. You still get the full score and every fix.</p>}
        </Card>
      </form>

      {res && !res.ok && <Callout tone="bad" icon={<AlertCircle />}>{res.error}</Callout>}

      {res?.ok && (
        <div ref={results} className="scroll-mt-24 space-y-6">
          <Card className="grid gap-6 p-5 sm:p-6 md:grid-cols-[auto_1fr]">
            <div className="flex items-center gap-5 md:flex-col md:items-start">
              <ScoreRing value={res.result.score} max={100} size={112} />
              <div>
                <div className="font-display text-[28px] leading-none">{res.result.grade}</div>
                <div className="mt-1 text-[13px] text-muted">for {res.result.keywords.target}</div>
              </div>
            </div>
            <div className="grid content-start gap-3 sm:grid-cols-2">
              {res.result.categories.map((c) => (
                <div key={c.name}>
                  <div className="flex justify-between text-[13px]"><span className="font-medium">{c.name}</span><span className="text-muted tabular-nums">{c.points}/{c.max}</span></div>
                  <Progress value={c.points / c.max} tone={c.points / c.max >= 0.85 ? "good" : c.points / c.max >= 0.5 ? "warn" : "bad"} className="mt-1.5" />
                </div>
              ))}
              {res.advice?.summary && <p className="text-[14px] leading-relaxed text-muted sm:col-span-2">{res.advice.summary}</p>}
            </div>
          </Card>

          <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
            <Card className="p-5 sm:p-6">
              <div className="text-[14px] font-semibold">How to reach 100</div>
              <ul className="mt-4 divide-y divide-border">
                {[...res.result.checks].sort((a, b) => b.max - b.points - (a.max - a.points)).map((c) => {
                  const full = c.points >= c.max;
                  return (
                    <li key={c.id} className="flex gap-3 py-3">
                      {full ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-good" /> : <AlertCircle className={cn("mt-0.5 size-4 shrink-0", c.points > 0 ? "text-warn" : "text-bad")} />}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-3">
                          <span className={cn("text-[14px]", full ? "text-muted" : "font-medium")}>{c.label}</span>
                          <span className="shrink-0 text-[12.5px] text-faint tabular-nums">{c.points}/{c.max}</span>
                        </div>
                        {!full && <p className="mt-1 text-[13.5px] leading-relaxed text-muted">{c.fix}</p>}
                        {c.detail && !full && <p className="mt-1 text-[12.5px] text-faint">{c.detail}</p>}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </Card>

            <div className="space-y-6">
              <Card className="p-5">
                <div className="text-[14px] font-semibold">Keywords</div>
                <p className="mt-1 text-[12.5px] text-muted">{res.result.keywords.matched.length} of {res.result.keywords.matched.length + res.result.keywords.missing.length} found</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {res.result.keywords.matched.map((k) => <Badge key={k} tone="good"><Check className="size-3" />{k}</Badge>)}
                  {res.result.keywords.missing.map((k) => <Badge key={k} tone="bad"><X className="size-3" />{k}</Badge>)}
                  {res.advice?.extraKeywords.map((k) => <Badge key={`x-${k}`} tone="warn">{k}</Badge>)}
                </div>
                {!!res.advice?.extraKeywords.length && <p className="mt-2 text-[12px] text-faint">Amber: other terms from the job description worth adding if you have them.</p>}
              </Card>
              <Card className="p-5">
                <div className="text-[14px] font-semibold">At a glance</div>
                <dl className="mt-3 grid grid-cols-2 gap-3 text-[13px]">
                  <div><dt className="text-muted">Words</dt><dd className="text-[18px] font-semibold tabular-nums">{res.result.stats.words}</dd></div>
                  <div><dt className="text-muted">Bullets</dt><dd className="text-[18px] font-semibold tabular-nums">{res.result.stats.bullets}</dd></div>
                  <div><dt className="text-muted">With numbers</dt><dd className="text-[18px] font-semibold tabular-nums">{res.result.stats.quantified}</dd></div>
                  <div><dt className="text-muted">Action verbs</dt><dd className="text-[18px] font-semibold tabular-nums">{res.result.stats.strongVerbs}</dd></div>
                </dl>
              </Card>
              <Card className="p-5">
                <div className="text-[14px] font-semibold">Rebuild it ATS-friendly</div>
                <p className="mt-1 text-[13px] text-muted">Open this resume in the Resume Builder, apply the fixes, pick a template and download a clean PDF.</p>
                <Button variant="primary" className="mt-4 w-full flex-row-reverse" icon={<ArrowRight />} onClick={openInBuilder}>Open in Resume Builder</Button>
              </Card>
            </div>
          </div>

          {res.advice && (res.advice.priorities.length > 0 || res.advice.rewrites.length > 0) && (
            <Card className="p-5 sm:p-6">
              <div className="flex items-center gap-2 text-[14px] font-semibold"><Sparkles className="size-4 text-highlight" /> AI suggestions</div>
              {res.advice.priorities.length > 0 && (
                <ol className="mt-4 space-y-2 text-[14px] leading-relaxed">
                  {res.advice.priorities.map((p, i) => <li key={i} className="flex gap-3"><span className="font-display text-[18px] leading-6 text-highlight">{i + 1}</span>{p}</li>)}
                </ol>
              )}
              {res.advice.rewrites.length > 0 && (
                <div className="mt-6">
                  <div className="text-[12px] font-semibold tracking-[0.08em] text-muted uppercase">Bullet rewrites</div>
                  <div className="mt-3 space-y-3">
                    {res.advice.rewrites.map((r, i) => (
                      <div key={i} className="grid gap-2 rounded-lg border border-border p-3 text-[13.5px] md:grid-cols-2">
                        <p className="text-muted line-through decoration-faint/60">{r.before}</p>
                        <div className="flex items-start gap-2">
                          <p className="flex-1">{r.after}</p>
                          <button type="button" aria-label="Copy rewrite" onClick={() => navigator.clipboard.writeText(r.after).then(() => toast.success("Copied"))} className="grid size-7 shrink-0 place-items-center rounded-md text-muted hover:bg-surface-2"><ClipboardCopy className="size-3.5" /></button>
                        </div>
                      </div>
                    ))}
                  </div>
                  <p className="mt-2 text-[12px] text-faint">Replace placeholders like [X%] with your real numbers. Never add results you can&apos;t back up in an interview.</p>
                </div>
              )}
              {res.advice.suggestedSummary && (
                <div className="mt-6 flex gap-3 rounded-lg bg-surface-2 p-4 text-[14px] leading-relaxed">
                  <Lightbulb className="mt-0.5 size-4 shrink-0 text-highlight" />
                  <div><div className="font-medium">Suggested summary</div><p className="mt-1 text-muted">{res.advice.suggestedSummary}</p></div>
                </div>
              )}
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
