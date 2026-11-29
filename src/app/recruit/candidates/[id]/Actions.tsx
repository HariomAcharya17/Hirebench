"use client";

import { CalendarClock, ChevronDown, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { addNote, deleteApplication, moveStage, scheduleHr, scoreTurn } from "@/app/actions/recruit";
import { Button, Card, Field, Input, Select, Textarea, cn } from "@/components/ui";
import type { Stage } from "@/db/schema";
import { STAGE_INFO } from "@/lib/stages";

const VERB: Partial<Record<Stage, string>> = {
  interview: "Invite to interview",
  coding: "Invite to coding round",
  review: "Move to team review",
  offer: "Make an offer",
  hired: "Mark as hired",
  rejected: "Reject",
};

export function CandidateActions({ applicationId, stage, moves, hasCoding, admin }: { applicationId: string; stage: Stage; moves: Stage[]; hasCoding: boolean; admin: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [mode, setMode] = useState<null | "move" | "hr" | "delete">(null);
  const [target, setTarget] = useState<Stage | null>(null);
  const [reason, setReason] = useState("");
  const [menu, setMenu] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const options = moves.filter((m) => m !== "hr" && (hasCoding || m !== "coding"));
  const canHr = stage === "review" || stage === "hr";

  useEffect(() => {
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setMenu(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const doMove = () =>
    start(async () => {
      if (!target) return;
      const r = await moveStage(applicationId, target, reason);
      if (r.ok) {
        toast.success(r.message ?? "Done");
        setMode(null);
        setReason("");
        router.refresh();
      } else toast.error(r.error);
    });

  return (
    <div className="w-full lg:w-auto" ref={ref}>
      <div className="flex flex-wrap gap-2 lg:justify-end">
        {canHr && (
          <Button variant="primary" icon={<CalendarClock />} onClick={() => setMode(mode === "hr" ? null : "hr")}>
            {stage === "hr" ? "Reschedule HR" : "Schedule HR round"}
          </Button>
        )}
        {options.length > 0 && (
          <div className="relative">
            <Button onClick={() => setMenu((m) => !m)} icon={<ChevronDown />} className="flex-row-reverse" aria-haspopup="menu" aria-expanded={menu}>
              Move candidate
            </Button>
            {menu && (
              <div role="menu" className="absolute right-0 z-20 mt-1.5 w-56 rounded-xl border border-border bg-surface p-1.5 shadow-pop">
                {options.map((m) => (
                  <button
                    key={m}
                    role="menuitem"
                    onClick={() => {
                      setTarget(m);
                      setMode("move");
                      setMenu(false);
                    }}
                    className={cn("w-full rounded-lg px-3 py-2 text-left text-[13.5px] hover:bg-surface-2", m === "rejected" && "text-bad")}
                  >
                    {VERB[m] ?? STAGE_INFO[m].label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        {admin && (
          <Button variant="ghost" icon={<Trash2 />} onClick={() => setMode(mode === "delete" ? null : "delete")} aria-label="Delete application" title="Delete application" />
        )}
      </div>

      {mode === "move" && target && (
        <Card className="mt-3 space-y-3 p-4 lg:w-96">
          <div className="text-[14px] font-medium">{VERB[target] ?? STAGE_INFO[target].label}?</div>
          <p className="text-[12.5px] text-muted">
            {target === "rejected"
              ? "The candidate sees a polite update on their application page. Your reason stays internal."
              : target === "interview" || target === "coding"
                ? "The candidate sees the invitation on their dashboard. Any earlier attempt at this step is cleared."
                : "The candidate sees the update on their application page."}
          </p>
          <Textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={target === "rejected" ? "Reason (internal, recommended)" : "Note (optional, internal)"} maxLength={1000} />
          <div className="flex gap-2">
            <Button variant={target === "rejected" ? "danger" : "primary"} loading={pending} onClick={doMove}>Confirm</Button>
            <Button variant="ghost" onClick={() => setMode(null)}>Cancel</Button>
          </div>
        </Card>
      )}
      {mode === "hr" && <HrForm applicationId={applicationId} onDone={() => setMode(null)} />}
      {mode === "delete" && (
        <Card className="mt-3 space-y-3 p-4 lg:w-96">
          <div className="text-[14px] font-medium text-bad">Delete this application?</div>
          <p className="text-[12.5px] text-muted">This permanently removes the resume, interview, coding submissions and timeline. The candidate&apos;s account stays. This can&apos;t be undone.</p>
          <div className="flex gap-2">
            <Button
              variant="danger"
              loading={pending}
              onClick={() =>
                start(async () => {
                  const r = await deleteApplication(applicationId);
                  if (r.ok) {
                    toast.success("Application deleted.");
                    router.push("/recruit/candidates");
                  } else toast.error(r.error);
                })
              }
            >
              Delete permanently
            </Button>
            <Button variant="ghost" onClick={() => setMode(null)}>Cancel</Button>
          </div>
        </Card>
      )}
    </div>
  );
}

function HrForm({ applicationId, onDone }: { applicationId: string; onDone: () => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [when, setWhen] = useState("");
  const [mode, setMode] = useState<"Video call" | "Phone call" | "In person">("Video call");
  const [location, setLocation] = useState("");
  const [note, setNote] = useState("");
  return (
    <Card className="mt-3 space-y-3 p-4 lg:w-96">
      <div className="text-[14px] font-medium">Schedule the HR round</div>
      <Field label="Date and time" htmlFor="hr-when">
        <Input id="hr-when" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
      </Field>
      <Field label="Format" htmlFor="hr-mode">
        <Select id="hr-mode" value={mode} onChange={(e) => setMode(e.target.value as typeof mode)}>
          <option>Video call</option>
          <option>Phone call</option>
          <option>In person</option>
        </Select>
      </Field>
      <Field label={mode === "In person" ? "Address" : mode === "Phone call" ? "Phone number" : "Meeting link"} htmlFor="hr-loc">
        <Input id="hr-loc" value={location} onChange={(e) => setLocation(e.target.value)} placeholder={mode === "Video call" ? "https://meet.google.com/…" : ""} />
      </Field>
      <Field label="Message (optional)" htmlFor="hr-note">
        <Textarea id="hr-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} maxLength={600} />
      </Field>
      <div className="flex gap-2">
        <Button
          variant="primary"
          loading={pending}
          onClick={() =>
            start(async () => {
              // datetime-local has no time zone: send it as the recruiter's local time in ISO form.
              const iso = when ? new Date(when).toISOString() : "";
              const r = await scheduleHr(applicationId, { when: iso, mode, location, note });
              if (r.ok) {
                toast.success(r.message ?? "Scheduled");
                onDone();
                router.refresh();
              } else toast.error(r.error);
            })
          }
        >
          Schedule and email
        </Button>
        <Button variant="ghost" onClick={onDone}>Cancel</Button>
      </div>
    </Card>
  );
}

export function NoteForm({ applicationId }: { applicationId: string }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [pending, start] = useTransition();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await addNote(applicationId, text);
          if (r.ok) {
            setText("");
            router.refresh();
          } else toast.error(r.error);
        });
      }}
      className="space-y-2"
    >
      <Textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder="Add a private note for the team…" maxLength={2000} />
      <Button type="submit" size="sm" loading={pending} disabled={!text.trim()}>Add note</Button>
    </form>
  );
}

export function TurnScore({ turnId, current }: { turnId: string; current: number | null }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [score, setScore] = useState(current ?? 5);
  const [note, setNote] = useState("");
  const [pending, start] = useTransition();
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="mt-2 text-[12.5px] text-accent hover:underline">
        {current == null ? "Score this answer" : "Override score"}
      </button>
    );
  return (
    <div className="mt-3 flex flex-wrap items-end gap-2 rounded-xl border border-border p-3">
      <label className="text-[12px] text-muted">
        Score (0–10)
        <Input type="number" min={0} max={10} step={0.5} value={score} onChange={(e) => setScore(Number(e.target.value))} className="mt-1 h-8 w-20" />
      </label>
      <label className="min-w-40 flex-1 text-[12px] text-muted">
        Why
        <Input value={note} onChange={(e) => setNote(e.target.value)} className="mt-1 h-8" placeholder="Short reason" maxLength={300} />
      </label>
      <Button
        size="sm"
        variant="primary"
        loading={pending}
        onClick={() =>
          start(async () => {
            const r = await scoreTurn(turnId, score, note);
            if (r.ok) {
              toast.success(r.message ?? "Saved");
              setOpen(false);
              router.refresh();
            } else toast.error(r.error);
          })
        }
      >
        Save
      </Button>
      <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
    </div>
  );
}
