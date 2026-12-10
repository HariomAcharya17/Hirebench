"use client";

import { AlertCircle, ArrowRight, Check, FileText, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { beginPractice } from "@/app/actions/practice";
import { Button, ButtonLink, Callout, Card, cn, Field, Input } from "@/components/ui";
import { PRACTICE_LENGTHS, PRACTICE_LEVELS, PRACTICE_ROLES } from "@/lib/practiceRoles";

const GROUPS = [...new Set(PRACTICE_ROLES.map((r) => r.group))];

export function PracticeSetup({ signedIn, hasResume, ai }: { signedIn: boolean; hasResume: boolean; ai: boolean }) {
  const router = useRouter();
  const [role, setRole] = useState("full-stack");
  const [customTitle, setCustomTitle] = useState("");
  const [customSkills, setCustomSkills] = useState("");
  const [level, setLevel] = useState<(typeof PRACTICE_LEVELS)[number]["key"]>("entry");
  const [length, setLength] = useState(1);
  const [useResume, setUseResume] = useState(hasResume);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const go = () =>
    start(async () => {
      setError(null);
      const r = await beginPractice({ roleKey: role, customTitle, customSkills, level, length, useResume: hasResume && useResume });
      if (!r.ok) setError(r.error);
      else router.push(`/practice/${r.data.id}`);
    });

  const chip = (on: boolean) =>
    cn("rounded-lg border px-3 py-2 text-left text-[13.5px] transition-colors", on ? "border-accent bg-accent-soft text-accent-text ring-1 ring-accent" : "border-border bg-surface/60 text-muted hover:border-border-strong hover:text-text");

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <Card className="p-5 sm:p-6">
        <div className="text-[14px] font-semibold">1. Choose a role</div>
        <div className="mt-4 space-y-5">
          {GROUPS.map((g) => (
            <div key={g}>
              <div className="mb-2 text-[12px] font-medium text-faint">{g}</div>
              <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {PRACTICE_ROLES.filter((r) => r.group === g).map((r) => (
                  <button key={r.key} type="button" onClick={() => setRole(r.key)} className={chip(role === r.key)} aria-pressed={role === r.key}>
                    <span className="flex items-center justify-between gap-2 font-medium text-text">
                      {r.title}
                      {role === r.key && <Check className="size-4 shrink-0 text-highlight" />}
                    </span>
                    <span className="mt-0.5 block text-[12.5px] leading-snug text-muted">{r.blurb}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
          <div>
            <div className="mb-2 text-[12px] font-medium text-faint">Something else</div>
            <button type="button" onClick={() => setRole("custom")} className={cn(chip(role === "custom"), "w-full sm:w-auto")} aria-pressed={role === "custom"}>
              <span className="font-medium text-text">Custom role</span>
              <span className="mt-0.5 block text-[12.5px] text-muted">Type any job title and the skills to cover.</span>
            </button>
            {role === "custom" && (
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <Field label="Role" htmlFor="ct"><Input id="ct" value={customTitle} onChange={(e) => setCustomTitle(e.target.value)} placeholder="e.g. Salesforce Developer" maxLength={80} /></Field>
                <Field label="Skills to cover" htmlFor="cs" hint="Separate with commas"><Input id="cs" value={customSkills} onChange={(e) => setCustomSkills(e.target.value)} placeholder="Apex, SOQL, Lightning" maxLength={300} /></Field>
              </div>
            )}
          </div>
        </div>
      </Card>

      <div className="space-y-4 lg:sticky lg:top-24 lg:self-start">
        <Card className="p-5">
          <div className="text-[14px] font-semibold">2. Your level</div>
          <div className="mt-3 grid gap-2">
            {PRACTICE_LEVELS.map((l) => (
              <button key={l.key} type="button" onClick={() => setLevel(l.key)} className={chip(level === l.key)} aria-pressed={level === l.key}>{l.label}</button>
            ))}
          </div>
          <div className="mt-5 text-[14px] font-semibold">3. Length</div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {PRACTICE_LENGTHS.map((l, i) => (
              <button key={l.label} type="button" onClick={() => setLength(i)} className={cn(chip(length === i), "text-center")} aria-pressed={length === i} title={l.hint}>
                <span className="block font-medium text-text">{l.label}</span>
                <span className="block text-[11.5px]">{l.minutes} min</span>
              </button>
            ))}
          </div>
          {signedIn && (
            <label className={cn("mt-5 flex items-start gap-3 rounded-lg border border-border p-3 text-[13px]", !hasResume && "opacity-60")}>
              <input type="checkbox" className="mt-0.5 size-4 accent-[var(--accent)]" checked={hasResume && useResume} disabled={!hasResume} onChange={(e) => setUseResume(e.target.checked)} />
              <span>
                <span className="flex items-center gap-1.5 font-medium"><FileText className="size-3.5" /> Ask about my resume</span>
                <span className="block text-muted">{hasResume ? "Uses your Resume Builder resume, or the one from your latest application." : "Build a resume or apply to a job first to use this."}</span>
              </span>
            </label>
          )}
        </Card>

        {!ai && <Callout tone="warn" icon={<Sparkles />}>AI is off on this site, so questions come from a standard bank and you review your own answers.</Callout>}
        {error && <Callout tone="bad" icon={<AlertCircle />}>{error}</Callout>}

        {signedIn ? (
          <Button variant="primary" size="lg" className="w-full flex-row-reverse" loading={pending} onClick={go} icon={!pending && <ArrowRight />}>
            {pending ? "Preparing your questions…" : "Start mock interview"}
          </Button>
        ) : (
          <ButtonLink href="/login?next=/practice" variant="primary" size="lg" className="w-full">Sign in to start</ButtonLink>
        )}
        <p className="text-center text-[12.5px] text-faint">Voice or typing. Works best in Chrome, Edge or Safari with headphones.</p>
      </div>
    </div>
  );
}
