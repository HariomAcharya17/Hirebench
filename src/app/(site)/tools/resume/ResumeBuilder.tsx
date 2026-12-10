"use client";

import { AlertCircle, ArrowDown, ArrowUp, Check, CheckCircle2, ChevronDown, Download, Eye, FileUp, Gauge, Loader2, PenLine, Plus, RotateCcw, Sparkles, Trash2, Wand2 } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { checkAts, type AtsResponse } from "@/app/actions/ats";
import { importResume, polishText, saveResumeDraft } from "@/app/actions/resume";
import { Button, Callout, Card, cn, Field, Input, ScoreRing, Select, Textarea } from "@/components/ui";
import { PRACTICE_ROLES } from "@/lib/practiceRoles";
import { emptyResume, sampleResume, TEMPLATE_INFO, uid } from "@/lib/resumeDefaults";
import { resumeToText } from "@/lib/resumeText";
import { RESUME_TEMPLATES, type ResumeData, type ResumeTemplate } from "@/lib/types";
import { IMPORT_KEY } from "../ats/AtsChecker";

const LOCAL_KEY = "hb-resume-draft";
const lines = (s: string) => s.split("\n");

function readLocal(): { data: ResumeData; template: ResumeTemplate } | null {
  try {
    const v = JSON.parse(localStorage.getItem(LOCAL_KEY) ?? "null");
    return v?.data ? v : null;
  } catch {
    return null;
  }
}

function readImport(): string | null {
  try {
    const t = sessionStorage.getItem(IMPORT_KEY);
    sessionStorage.removeItem(IMPORT_KEY);
    return t;
  } catch {
    return null;
  }
}

export function ResumeBuilder({
  initial,
  initialTemplate,
  signedIn,
  ai,
  defaultName,
  defaultEmail,
}: {
  initial: ResumeData | null;
  initialTemplate: ResumeTemplate;
  signedIn: boolean;
  ai: boolean;
  defaultName: string;
  defaultEmail: string;
}) {
  const params = useSearchParams();
  // Read browser storage once, on the first render (this component never renders on the server).
  const [boot] = useState(() => ({ local: signedIn ? null : readLocal(), importText: params.get("import") === "1" ? readImport() : null }));
  const [data, setData] = useState<ResumeData>(() => initial ?? boot.local?.data ?? { ...emptyResume(), name: defaultName, email: defaultEmail });
  const [template, setTemplate] = useState<ResumeTemplate>(() => (signedIn ? initialTemplate : (boot.local?.template ?? initialTemplate)));
  const [mobileView, setMobileView] = useState<"edit" | "preview">("edit");
  const [saved, setSaved] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [rendering, setRendering] = useState(false);
  const [importing, setImporting] = useState(false);
  const [ats, setAts] = useState<AtsResponse | null>(null);
  const [atsRole, setAtsRole] = useState("full-stack");
  const [atsBusy, setAtsBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const first = useRef(true);

  const runImport = async (form: FormData) => {
    setImporting(true);
    const r = await importResume(form);
    setImporting(false);
    if (!r.ok) return toast.error(r.error);
    setData(r.data);
    toast.success("Resume imported. Check each section, then pick a template.");
  };

  // Text handed over from the ATS checker.
  useEffect(() => {
    const text = boot.importText;
    if (!text) return;
    if (!ai) {
      toast.info("Importing needs AI, which isn't on for this site. Fill in the fields instead.");
      return;
    }
    const f = new FormData();
    f.set("resumeText", text);
    const t = setTimeout(() => void runImport(f), 0);
    return () => clearTimeout(t);
    // Runs once on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Autosave: to the account when signed in, otherwise to this browser.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(async () => {
      if (!signedIn) {
        try {
          localStorage.setItem(LOCAL_KEY, JSON.stringify({ data, template }));
          setSaved("saved");
        } catch {
          setSaved("error");
        }
        return;
      }
      setSaved("saving");
      const r = await saveResumeDraft(data, template);
      setSaved(r.ok ? "saved" : "error");
    }, 1200);
    return () => clearTimeout(t);
  }, [data, template, signedIn]);

  // Live PDF preview, redrawn shortly after each change.
  useEffect(() => {
    let cancelled = false;
    let url: string | null = null;
    const t = setTimeout(async () => {
      setRendering(true);
      try {
        const blob = await renderPdf(data, template);
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setPdfUrl(url);
      } catch (e) {
        console.error(e);
      } finally {
        if (!cancelled) setRendering(false);
      }
    }, 450);
    return () => {
      cancelled = true;
      clearTimeout(t);
      if (url) setTimeout(() => URL.revokeObjectURL(url!), 5000);
    };
  }, [data, template]);

  const set = <K extends keyof ResumeData>(k: K, v: ResumeData[K]) => setData((d) => ({ ...d, [k]: v }));

  const download = async () => {
    try {
      const blob = await renderPdf(data, template);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${(data.name || "Resume").trim().replace(/[^\w]+/g, "_")}_Resume.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    } catch (e) {
      console.error(e);
      toast.error("Couldn't create the PDF. Please try again.");
    }
  };

  const runAts = async () => {
    const text = resumeToText(data);
    if (text.length < 300) return toast.error("Add more to your resume first. The check needs at least a few sections.");
    setAtsBusy(true);
    const f = new FormData();
    f.set("resumeText", text);
    f.set("roleKey", atsRole);
    const r = await checkAts(f);
    setAtsBusy(false);
    setAts(r);
  };

  const reset = (to: "sample" | "empty") => {
    if (!confirm(to === "sample" ? "Replace your resume with the sample? Your current content will be lost." : "Clear every field? This can't be undone.")) return;
    setData(to === "sample" ? sampleResume() : { ...emptyResume(), name: defaultName, email: defaultEmail });
  };

  const context = `${data.headline || "Candidate"}. ${data.skills.map((s) => s.items).join(", ")}`.slice(0, 600);

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="mb-2 text-[13px] text-muted">Career tools</div>
          <h1 className="font-display text-[30px] leading-tight tracking-tight sm:text-[36px]">Resume builder</h1>
          <p className="mt-1.5 max-w-2xl text-[15px] text-muted">Every template is single-column with real text, so applicant tracking systems read it correctly.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 flex items-center gap-1.5 text-[12.5px] text-faint" aria-live="polite">
            {saved === "saving" ? <><Loader2 className="size-3.5 animate-spin" /> Saving</> : saved === "saved" ? <><Check className="size-3.5" /> {signedIn ? "Saved to your account" : "Saved in this browser"}</> : saved === "error" ? <><AlertCircle className="size-3.5 text-bad" /> Not saved</> : null}
          </span>
          <input
            ref={fileInput}
            type="file"
            accept=".pdf,.docx,.txt"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (!f) return;
              const form = new FormData();
              form.set("resume", f);
              void runImport(form);
            }}
          />
          <Button size="sm" icon={importing ? <Loader2 className="animate-spin" /> : <FileUp />} disabled={importing || !ai} title={ai ? "Fill the fields from an existing resume" : "Needs AI"} onClick={() => fileInput.current?.click()}>
            {importing ? "Importing…" : "Import resume"}
          </Button>
          <Button size="sm" variant="ghost" icon={<RotateCcw />} onClick={() => reset("sample")}>Sample</Button>
          <Button size="sm" variant="ghost" icon={<Trash2 />} onClick={() => reset("empty")}>Clear</Button>
          <Button size="sm" variant="primary" icon={<Download />} onClick={download}>Download PDF</Button>
        </div>
      </div>

      {!signedIn && <Callout tone="neutral" className="mt-5">Your resume is saved in this browser only. <Link href="/login?next=/tools/resume" className="font-medium text-text underline underline-offset-2">Sign in</Link> to keep it in your account and use it in mock interviews.</Callout>}

      <div className="mt-5 inline-flex gap-1 rounded-lg bg-surface-2 p-1 lg:hidden">
        {(["edit", "preview"] as const).map((v) => (
          <button key={v} type="button" onClick={() => setMobileView(v)} className={cn("flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[13px] font-medium capitalize", mobileView === v ? "bg-surface text-text shadow-card" : "text-muted")}>
            {v === "edit" ? <PenLine className="size-3.5" /> : <Eye className="size-3.5" />} {v}
          </button>
        ))}
      </div>

      <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        {/* Editor */}
        <div className={cn("space-y-4", mobileView === "preview" && "hidden lg:block")}>
          <Section title="Personal details" defaultOpen>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Full name"><Input value={data.name} onChange={(e) => set("name", e.target.value)} maxLength={120} /></Field>
              <Field label="Headline"><Input value={data.headline} onChange={(e) => set("headline", e.target.value)} placeholder="Frontend Developer" maxLength={160} /></Field>
              <Field label="Email"><Input type="email" value={data.email} onChange={(e) => set("email", e.target.value)} maxLength={160} /></Field>
              <Field label="Phone"><Input value={data.phone} onChange={(e) => set("phone", e.target.value)} placeholder="+91 98765 43210" maxLength={60} /></Field>
              <Field label="City, country"><Input value={data.location} onChange={(e) => set("location", e.target.value)} maxLength={120} /></Field>
              <Field label="Links" hint="LinkedIn, GitHub or portfolio. One per line.">
                <Textarea rows={2} value={data.links.join("\n")} onChange={(e) => set("links", lines(e.target.value).slice(0, 5))} placeholder="linkedin.com/in/you" />
              </Field>
            </div>
          </Section>

          <Section title="Summary" defaultOpen>
            <Textarea rows={4} value={data.summary} onChange={(e) => set("summary", e.target.value)} placeholder="2–3 lines: your role, strongest skills and one result." maxLength={1200} />
            {ai && <PolishButton label={data.summary ? "Improve summary" : "Write it for me"} run={() => polishText({ kind: "summary", context: resumeToText(data), items: [data.summary] })} apply={(r) => set("summary", r[0]!)} />}
          </Section>

          <Section title="Experience" count={data.experience.length}>
            <List
              items={data.experience}
              onChange={(v) => set("experience", v)}
              addLabel="Add experience"
              make={() => ({ id: uid(), title: "", org: "", location: "", start: "", end: "", bullets: [""] })}
              render={(e, up) => (
                <>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Job title"><Input value={e.title} onChange={(x) => up({ ...e, title: x.target.value })} maxLength={160} /></Field>
                    <Field label="Company"><Input value={e.org} onChange={(x) => up({ ...e, org: x.target.value })} maxLength={160} /></Field>
                    <Field label="Location"><Input value={e.location} onChange={(x) => up({ ...e, location: x.target.value })} maxLength={120} /></Field>
                    <div className="grid grid-cols-2 gap-2">
                      <Field label="Start"><Input value={e.start} onChange={(x) => up({ ...e, start: x.target.value })} placeholder="Jun 2023" maxLength={40} /></Field>
                      <Field label="End"><Input value={e.end} onChange={(x) => up({ ...e, end: x.target.value })} placeholder="Present" maxLength={40} /></Field>
                    </div>
                  </div>
                  <BulletsField value={e.bullets} onChange={(b) => up({ ...e, bullets: b })} ai={ai} context={`${e.title} at ${e.org}. ${context}`} />
                </>
              )}
            />
          </Section>

          <Section title="Projects" count={data.projects.length}>
            <List
              items={data.projects}
              onChange={(v) => set("projects", v)}
              addLabel="Add project"
              make={() => ({ id: uid(), name: "", tech: "", link: "", bullets: [""] })}
              render={(p, up) => (
                <>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Project name"><Input value={p.name} onChange={(x) => up({ ...p, name: x.target.value })} maxLength={160} /></Field>
                    <Field label="Tech used"><Input value={p.tech} onChange={(x) => up({ ...p, tech: x.target.value })} placeholder="React, Firebase" maxLength={200} /></Field>
                    <Field label="Link" className="sm:col-span-2"><Input value={p.link} onChange={(x) => up({ ...p, link: x.target.value })} placeholder="github.com/you/project" maxLength={200} /></Field>
                  </div>
                  <BulletsField value={p.bullets} onChange={(b) => up({ ...p, bullets: b })} ai={ai} context={`Project ${p.name} using ${p.tech}. ${context}`} />
                </>
              )}
            />
          </Section>

          <Section title="Education" count={data.education.length}>
            <List
              items={data.education}
              onChange={(v) => set("education", v)}
              addLabel="Add education"
              make={() => ({ id: uid(), degree: "", school: "", location: "", start: "", end: "", detail: "" })}
              render={(e, up) => (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Degree"><Input value={e.degree} onChange={(x) => up({ ...e, degree: x.target.value })} placeholder="B.Tech, Computer Science" maxLength={200} /></Field>
                  <Field label="College or school"><Input value={e.school} onChange={(x) => up({ ...e, school: x.target.value })} maxLength={200} /></Field>
                  <Field label="Location"><Input value={e.location} onChange={(x) => up({ ...e, location: x.target.value })} maxLength={120} /></Field>
                  <div className="grid grid-cols-2 gap-2">
                    <Field label="Start"><Input value={e.start} onChange={(x) => up({ ...e, start: x.target.value })} maxLength={40} /></Field>
                    <Field label="End"><Input value={e.end} onChange={(x) => up({ ...e, end: x.target.value })} maxLength={40} /></Field>
                  </div>
                  <Field label="Details" className="sm:col-span-2"><Input value={e.detail} onChange={(x) => up({ ...e, detail: x.target.value })} placeholder="CGPA 8.4 / 10, relevant coursework" maxLength={300} /></Field>
                </div>
              )}
            />
          </Section>

          <Section title="Skills" count={data.skills.filter((s) => s.items.trim()).length}>
            <div className="space-y-2">
              {data.skills.map((s, i) => (
                <div key={s.id} className="flex gap-2">
                  <Input aria-label="Skill group" className="w-36 shrink-0" value={s.label} onChange={(e) => set("skills", data.skills.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} placeholder="Group" maxLength={60} />
                  <Input aria-label="Skills" value={s.items} onChange={(e) => set("skills", data.skills.map((x, j) => (j === i ? { ...x, items: e.target.value } : x)))} placeholder="Comma-separated skills" maxLength={600} />
                  <Button variant="ghost" size="sm" aria-label="Remove group" className="h-10 px-2" onClick={() => set("skills", data.skills.filter((_, j) => j !== i))}><Trash2 /></Button>
                </div>
              ))}
              {data.skills.length < 10 && <Button size="sm" variant="ghost" icon={<Plus />} onClick={() => set("skills", [...data.skills, { id: uid(), label: "", items: "" }])}>Add skill group</Button>}
            </div>
          </Section>

          <Section title="Certifications and achievements" count={data.certifications.filter(Boolean).length + data.achievements.filter(Boolean).length}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Certifications" hint="One per line"><Textarea rows={4} value={data.certifications.join("\n")} onChange={(e) => set("certifications", lines(e.target.value).slice(0, 15))} /></Field>
              <Field label="Achievements" hint="One per line"><Textarea rows={4} value={data.achievements.join("\n")} onChange={(e) => set("achievements", lines(e.target.value).slice(0, 15))} /></Field>
            </div>
          </Section>
        </div>

        {/* Preview */}
        <div className={cn("space-y-4 lg:sticky lg:top-20 lg:self-start", mobileView === "edit" && "hidden lg:block")}>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {RESUME_TEMPLATES.map((t) => (
              <button key={t} type="button" onClick={() => setTemplate(t)} aria-pressed={template === t} title={TEMPLATE_INFO[t].blurb} className={cn("rounded-lg border px-3 py-2 text-left transition-colors", template === t ? "border-accent bg-accent-soft ring-1 ring-accent" : "border-border hover:border-border-strong")}>
                <span className="flex items-center justify-between text-[13px] font-medium">{TEMPLATE_INFO[t].name}{template === t && <Check className="size-3.5 text-highlight" />}</span>
                <span className="mt-0.5 block text-[11.5px] leading-snug text-muted">{TEMPLATE_INFO[t].blurb}</span>
              </button>
            ))}
          </div>

          <Card className="relative overflow-hidden">
            {rendering && <span className="absolute top-3 right-3 z-10 flex items-center gap-1.5 rounded-md bg-surface/90 px-2 py-1 text-[11.5px] text-muted shadow-card"><Loader2 className="size-3 animate-spin" /> Updating</span>}
            {pdfUrl ? (
              <iframe key={pdfUrl} src={`${pdfUrl}#toolbar=0&navpanes=0&view=FitH`} title="Resume preview" className="h-[min(78vh,980px)] w-full bg-white" />
            ) : (
              <div className="grid h-[60vh] place-items-center text-muted"><Loader2 className="size-5 animate-spin" /></div>
            )}
          </Card>

          <Card className="p-4">
            <div className="flex flex-wrap items-end gap-2">
              <Field label="Check ATS score for" className="min-w-48 flex-1">
                <Select value={atsRole} onChange={(e) => setAtsRole(e.target.value)}>
                  {PRACTICE_ROLES.map((r) => <option key={r.key} value={r.key}>{r.title}</option>)}
                </Select>
              </Field>
              <Button icon={<Gauge />} loading={atsBusy} onClick={runAts}>Check score</Button>
            </div>
            {ats && !ats.ok && <p className="mt-3 text-[13px] text-bad">{ats.error}</p>}
            {ats?.ok && (
              <div className="mt-4 flex gap-4">
                <ScoreRing value={ats.result.score} max={100} size={72} />
                <div className="min-w-0 flex-1 text-[13px]">
                  <div className="font-medium">{ats.result.grade} for {ats.result.keywords.target}</div>
                  <ul className="mt-1.5 space-y-1 text-muted">
                    {[...ats.result.checks].filter((c) => c.points < c.max).sort((a, b) => b.max - b.points - (a.max - a.points)).slice(0, 4).map((c) => (
                      <li key={c.id} className="flex gap-1.5"><AlertCircle className="mt-0.5 size-3.5 shrink-0 text-warn" />{c.fix}</li>
                    ))}
                    {ats.result.checks.every((c) => c.points >= c.max) && <li className="flex gap-1.5 text-good"><CheckCircle2 className="size-3.5" /> Every check passes.</li>}
                  </ul>
                  <Link href="/tools/ats" className="mt-2 inline-block text-[12.5px] font-medium text-highlight underline-offset-2 hover:underline">Full report in the ATS checker</Link>
                </div>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

async function renderPdf(data: ResumeData, template: ResumeTemplate) {
  const [{ pdf }, { ResumePdf }] = await Promise.all([import("@react-pdf/renderer"), import("@/components/resume/ResumePdf")]);
  return pdf(<ResumePdf data={data} template={template} />).toBlob();
}

function Section({ title, count, defaultOpen, children }: { title: string; count?: number; defaultOpen?: boolean; children: ReactNode }) {
  return (
    <details open={defaultOpen} className="group rounded-xl border border-border bg-surface">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-[14px] font-semibold select-none">
        <span className="flex-1">{title}</span>
        {count !== undefined && <span className="text-[12px] font-normal text-faint">{count}</span>}
        <ChevronDown className="size-4 text-muted transition-transform group-open:rotate-180" />
      </summary>
      <div className="space-y-3 border-t border-border p-4">{children}</div>
    </details>
  );
}

function List<T extends { id: string }>({ items, onChange, make, render, addLabel }: { items: T[]; onChange: (v: T[]) => void; make: () => T; render: (item: T, update: (v: T) => void) => ReactNode; addLabel: string }) {
  const move = (i: number, d: -1 | 1) => {
    const next = [...items];
    [next[i], next[i + d]] = [next[i + d]!, next[i]!];
    onChange(next);
  };
  return (
    <div className="space-y-3">
      {items.map((it, i) => (
        <div key={it.id} className="space-y-3 rounded-lg border border-border bg-bg/50 p-3">
          <div className="flex justify-end gap-1">
            <Button variant="ghost" size="sm" className="px-2" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp /></Button>
            <Button variant="ghost" size="sm" className="px-2" aria-label="Move down" disabled={i === items.length - 1} onClick={() => move(i, 1)}><ArrowDown /></Button>
            <Button variant="ghost" size="sm" className="px-2" aria-label="Remove" onClick={() => onChange(items.filter((x) => x.id !== it.id))}><Trash2 /></Button>
          </div>
          {render(it, (v) => onChange(items.map((x) => (x.id === it.id ? v : x))))}
        </div>
      ))}
      <Button size="sm" variant="secondary" icon={<Plus />} onClick={() => onChange([...items, make()])}>{addLabel}</Button>
    </div>
  );
}

function BulletsField({ value, onChange, ai, context }: { value: string[]; onChange: (b: string[]) => void; ai: boolean; context: string }) {
  return (
    <Field label="Achievements" hint="One per line. Start with a verb and include a number where you can.">
      <Textarea rows={Math.min(8, Math.max(3, value.length + 1))} value={value.join("\n")} onChange={(e) => onChange(lines(e.target.value).slice(0, 12))} placeholder={"Built …\nReduced … by 30%"} />
      {ai && <PolishButton label="Improve with AI" run={() => polishText({ kind: "bullets", context, items: value })} apply={(r) => onChange(r)} />}
    </Field>
  );
}

function PolishButton({ label, run, apply }: { label: string; run: () => Promise<{ ok: true; data: string[] } | { ok: false; error: string }>; apply: (r: string[]) => void }) {
  const [busy, setBusy] = useState(false);
  const [suggestion, setSuggestion] = useState<string[] | null>(null);
  return (
    <div className="mt-2">
      {suggestion ? (
        <div className="space-y-2 rounded-lg border border-highlight/30 bg-highlight/5 p-3 text-[13px]">
          <div className="flex items-center gap-1.5 font-medium"><Sparkles className="size-3.5 text-highlight" /> Suggestion</div>
          {suggestion.map((s, i) => <p key={i} className="leading-relaxed">{suggestion.length > 1 ? `• ${s}` : s}</p>)}
          <p className="text-[12px] text-muted">Replace placeholders like [X%] with your real numbers.</p>
          <div className="flex gap-2">
            <Button size="sm" variant="primary" icon={<Check />} onClick={() => { apply(suggestion); setSuggestion(null); }}>Use this</Button>
            <Button size="sm" variant="ghost" onClick={() => setSuggestion(null)}>Discard</Button>
          </div>
        </div>
      ) : (
        <Button
          size="sm"
          variant="ghost"
          className="-ml-2 text-highlight hover:text-highlight"
          icon={busy ? <Loader2 className="animate-spin" /> : <Wand2 />}
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            const r = await run();
            setBusy(false);
            if (r.ok) setSuggestion(r.data);
            else toast.error(r.error);
          }}
        >
          {label}
        </Button>
      )}
    </div>
  );
}
