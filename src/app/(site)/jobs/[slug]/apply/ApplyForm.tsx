"use client";

import { AlertCircle, Check, FileText, Loader2, ShieldCheck, UploadCloud, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState } from "react";
import { applyToJob, type ApplyState } from "@/app/actions/apply";
import { Button, Callout, Card, cn, Textarea } from "@/components/ui";

const STEPS = ["Reading your resume", "Matching it to the role's skills", "Checking every claim against your resume", "Preparing your next step"];
const ACCEPT = ".pdf,.docx,.txt";

export function ApplyForm({ jobId, name, skills }: { jobId: string; name: string; skills: string[] }) {
  const router = useRouter();
  const [state, action, pending] = useActionState<ApplyState, FormData>(applyToJob, undefined);
  const [file, setFile] = useState<File | null>(null);
  const [paste, setPaste] = useState(false);
  const [drag, setDrag] = useState(false);
  const [step, setStep] = useState(0);
  const [localError, setLocalError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (state?.applicationId) router.push(`/applications/${state.applicationId}?new=1`);
  }, [state, router]);

  useEffect(() => {
    if (!pending) return;
    const t = setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 2200);
    return () => clearInterval(t);
  }, [pending]);

  const pick = (f: File | undefined | null) => {
    setLocalError(null);
    if (!f) return;
    if (!/\.(pdf|docx|txt)$/i.test(f.name)) return setLocalError("Upload a PDF, Word (.docx) or text file.");
    if (f.size > 5 * 1024 * 1024) return setLocalError("Resumes can be up to 5 MB.");
    setFile(f);
    // Keep the real <input> in sync so the file is part of the form data.
    if (input.current) {
      const dt = new DataTransfer();
      dt.items.add(f);
      input.current.files = dt.files;
    }
  };

  const clear = () => {
    setFile(null);
    if (input.current) input.current.value = "";
  };

  const error = localError ?? state?.error;

  if (pending || state?.applicationId) {
    return (
      <Card className="mt-8 p-8">
        <div className="flex items-center gap-3">
          <Loader2 className="size-5 animate-spin text-accent" />
          <div className="font-semibold">Submitting your application</div>
        </div>
        <ol className="mt-6 space-y-3">
          {STEPS.map((s, i) => (
            <li key={s} className={cn("flex items-center gap-3 text-sm transition", i > step ? "text-faint" : "text-text")}>
              <span className={cn("grid size-6 place-items-center rounded-full border text-[11px]", i < step ? "border-good bg-good text-white dark:text-black" : i === step ? "border-accent text-accent" : "border-border")}>
                {i < step ? <Check className="size-3.5" /> : i + 1}
              </span>
              {s}
            </li>
          ))}
        </ol>
        <p className="mt-6 text-[13px] text-muted">This usually takes 10 to 20 seconds. Please keep this page open.</p>
      </Card>
    );
  }

  return (
    <form action={action} className="mt-8 space-y-5">
      <input type="hidden" name="jobId" value={jobId} />

      {!paste ? (
        <div>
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
            className={cn(
              "flex cursor-pointer flex-col items-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition",
              drag ? "border-accent bg-accent-soft" : file ? "border-good/40 bg-good-soft/50" : "border-border-strong bg-surface hover:border-accent hover:bg-accent-soft/40",
            )}
          >
            <input ref={input} type="file" name="resume" accept={ACCEPT} className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
            {file ? (
              <div className="flex items-center gap-3 text-left">
                <span className="grid size-11 place-items-center rounded-xl bg-surface text-good shadow-card"><FileText className="size-5" /></span>
                <div className="min-w-0">
                  <div className="truncate font-medium">{file.name}</div>
                  <div className="text-[12.5px] text-muted">{(file.size / 1024).toFixed(0)} KB · ready to submit</div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    clear();
                  }}
                  className="ml-2 rounded-lg p-1.5 text-muted hover:bg-surface hover:text-text"
                  aria-label="Remove file"
                >
                  <X className="size-4" />
                </button>
              </div>
            ) : (
              <>
                <span className="grid size-12 place-items-center rounded-2xl bg-accent-soft text-accent-text"><UploadCloud className="size-6" /></span>
                <div className="mt-4 font-medium">Drop your resume here, or <span className="text-accent">browse</span></div>
                <div className="mt-1 text-[13px] text-muted">PDF, Word (.docx) or text, up to 5 MB</div>
              </>
            )}
          </label>
          <button type="button" onClick={() => setPaste(true)} className="mt-2 text-[13px] text-muted underline-offset-2 hover:text-text hover:underline">
            No file? Paste your resume as text
          </button>
        </div>
      ) : (
        <div>
          <Textarea name="resumeText" rows={14} placeholder={`Paste your resume here.\n\nInclude your projects, experience and skills (for this role: ${skills.join(", ")}).`} required minLength={300} />
          <button type="button" onClick={() => setPaste(false)} className="mt-2 text-[13px] text-muted underline-offset-2 hover:text-text hover:underline">
            Upload a file instead
          </button>
        </div>
      )}

      <Callout tone="neutral" icon={<ShieldCheck />} title="How your resume is used">
        It&apos;s compared with this role&apos;s requirements. Strengths are only counted when they quote your resume. Your name, photo, age, gender and
        college are not scored, and a person reviews every final decision.
      </Callout>

      <label className="flex items-start gap-3 text-[13.5px] text-muted">
        <input type="checkbox" name="consent" required className="mt-0.5 size-4 accent-[var(--accent)]" />
        <span>
          I, {name}, confirm this resume is mine and accurate, and I agree to it being reviewed for this role.
        </span>
      </label>

      {error && (
        <Callout tone="bad" icon={<AlertCircle />}>
          {error}
        </Callout>
      )}

      <Button type="submit" variant="primary" size="lg" className="w-full" disabled={!paste && !file}>
        Submit application
      </Button>
    </form>
  );
}
