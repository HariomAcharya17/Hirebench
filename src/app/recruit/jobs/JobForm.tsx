"use client";

import { AlertCircle, Check, Code2, FileSearch, Mic } from "lucide-react";
import Link from "next/link";
import { useActionState, useState } from "react";
import { saveJob, type JobFormState } from "@/app/actions/recruit";
import { Badge, Button, buttonClass, Callout, Card, cn, Field, Input, Select, Textarea } from "@/components/ui";
import type { Job } from "@/db/schema";

interface ProblemInfo {
  id: string;
  title: string;
  difficulty: string;
  topics: string[];
}

export function JobForm({ job, problems }: { job?: Job; problems: ProblemInfo[] }) {
  const [state, action, pending] = useActionState<JobFormState, FormData>(saveJob, undefined);
  const [picked, setPicked] = useState<string[]>(job?.codingProblems ?? []);
  const err = (k: string) => state?.fieldErrors?.[k];

  return (
    <form action={action} className="space-y-6">
      {job && <input type="hidden" name="id" value={job.id} />}
      {state?.error && <Callout tone="bad" icon={<AlertCircle />}>{state.error}</Callout>}

      <Card className="space-y-5 p-6">
        <h2 className="font-semibold">Role details</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Job title" htmlFor="title" error={err("title")}><Input id="title" name="title" defaultValue={job?.title} placeholder="Frontend Engineer" required /></Field>
          <Field label="Company" htmlFor="company" error={err("company")}><Input id="company" name="company" defaultValue={job?.company} required /></Field>
          <Field label="Location" htmlFor="location" error={err("location")}><Input id="location" name="location" defaultValue={job?.location} placeholder="Bengaluru, India" required /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Work mode" htmlFor="workMode">
              <Select id="workMode" name="workMode" defaultValue={job?.workMode ?? "remote"}>
                <option value="remote">Remote</option>
                <option value="hybrid">Hybrid</option>
                <option value="onsite">On-site</option>
              </Select>
            </Field>
            <Field label="Level" htmlFor="level">
              <Select id="level" name="level" defaultValue={job?.level ?? "entry"}>
                <option value="intern">Internship</option>
                <option value="entry">Entry</option>
                <option value="mid">Mid</option>
                <option value="senior">Senior</option>
                <option value="lead">Lead</option>
              </Select>
            </Field>
          </div>
          <Field label="Employment type" htmlFor="employmentType"><Input id="employmentType" name="employmentType" defaultValue={job?.employmentType ?? "Full-time"} /></Field>
          <div className="grid grid-cols-[90px_1fr_1fr] gap-2">
            <Field label="Currency" htmlFor="currency">
              <Select id="currency" name="currency" defaultValue={job?.currency ?? "INR"}>
                {["INR", "USD", "EUR", "GBP"].map((c) => <option key={c}>{c}</option>)}
              </Select>
            </Field>
            <Field label="Min salary / yr" htmlFor="salaryMin" error={err("salaryMin")}><Input id="salaryMin" name="salaryMin" type="number" min={0} defaultValue={job?.salaryMin ?? ""} /></Field>
            <Field label="Max salary / yr" htmlFor="salaryMax"><Input id="salaryMax" name="salaryMax" type="number" min={0} defaultValue={job?.salaryMax ?? ""} /></Field>
          </div>
        </div>
        <Field label="One-line summary" htmlFor="summary" error={err("summary")} hint="Shown on job cards.">
          <Input id="summary" name="summary" defaultValue={job?.summary} maxLength={240} required />
        </Field>
        <Field label="Description" htmlFor="description" error={err("description")} hint="Blank lines make paragraphs. Start lines with “- ” for bullet points. A short line above a list becomes a heading.">
          <Textarea id="description" name="description" rows={12} defaultValue={job?.description} required />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Required skills" htmlFor="skills" error={err("skills")} hint="Comma-separated. Used for skill matching and interview questions.">
            <Input id="skills" name="skills" defaultValue={job?.skills.join(", ")} placeholder="React, TypeScript, CSS" required />
          </Field>
          <Field label="Nice to have" htmlFor="niceToHave" hint="Comma-separated. Count half as much.">
            <Input id="niceToHave" name="niceToHave" defaultValue={job?.niceToHave.join(", ")} placeholder="Next.js, Testing" />
          </Field>
        </div>
      </Card>

      <Card className="space-y-5 p-6">
        <div>
          <h2 className="font-semibold">Hiring steps</h2>
          <p className="mt-1 text-[13px] text-muted">Pass marks decide who moves forward automatically. Below the mark, candidates go to team review. Nobody is rejected without a person deciding.</p>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-border p-4">
            <div className="flex items-center gap-2 text-[13.5px] font-medium"><FileSearch className="size-4 text-accent" /> Resume screening</div>
            <Field label="Pass mark (0–100)" htmlFor="screenThreshold" className="mt-3" error={err("screenThreshold")}>
              <Input id="screenThreshold" name="screenThreshold" type="number" min={0} max={100} defaultValue={job?.screenThreshold ?? 60} />
            </Field>
          </div>
          <div className="rounded-xl border border-border p-4">
            <div className="flex items-center gap-2 text-[13.5px] font-medium"><Mic className="size-4 text-accent" /> AI interview</div>
            <div className="mt-3 grid grid-cols-3 gap-2">
              <Field label="Questions" htmlFor="interviewQuestions"><Input id="interviewQuestions" name="interviewQuestions" type="number" min={4} max={10} defaultValue={job?.interviewQuestions ?? 6} /></Field>
              <Field label="Minutes" htmlFor="interviewMinutes"><Input id="interviewMinutes" name="interviewMinutes" type="number" min={10} max={90} defaultValue={job?.interviewMinutes ?? 30} /></Field>
              <Field label="Pass /10" htmlFor="interviewThreshold"><Input id="interviewThreshold" name="interviewThreshold" type="number" min={0} max={10} step={0.5} defaultValue={job?.interviewThreshold ?? 6} /></Field>
            </div>
          </div>
          <div className="rounded-xl border border-border p-4">
            <div className="flex items-center gap-2 text-[13.5px] font-medium"><Code2 className="size-4 text-accent" /> Coding round</div>
            <Field label="Time limit (minutes)" htmlFor="codingMinutes" className="mt-3">
              <Input id="codingMinutes" name="codingMinutes" type="number" min={15} max={180} defaultValue={job?.codingMinutes ?? 45} />
            </Field>
          </div>
        </div>
        <div>
          <div className="text-[13px] font-medium">Coding problems <span className="font-normal text-muted">· pick up to 4, or none to skip the coding round</span></div>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {problems.map((p) => {
              const on = picked.includes(p.id);
              return (
                <label key={p.id} className={cn("flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition", on ? "border-accent bg-accent-soft/50" : "border-border hover:border-border-strong")}>
                  <input
                    type="checkbox"
                    name="codingProblems"
                    value={p.id}
                    checked={on}
                    onChange={() => setPicked((x) => (on ? x.filter((i) => i !== p.id) : x.length < 4 ? [...x, p.id] : x))}
                    className="sr-only"
                  />
                  <span className={cn("mt-0.5 grid size-4 shrink-0 place-items-center rounded border", on ? "border-accent bg-accent text-white" : "border-border-strong")}>{on && <Check className="size-3" />}</span>
                  <span className="min-w-0">
                    <span className="flex items-center gap-2 text-[13.5px] font-medium">{p.title} <Badge tone={p.difficulty === "Easy" ? "good" : "warn"}>{p.difficulty}</Badge></span>
                    <span className="text-[12px] text-muted">{p.topics.join(" · ")}</span>
                  </span>
                </label>
              );
            })}
          </div>
        </div>
      </Card>

      <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
        <Field label="Visibility" htmlFor="status" className="sm:w-64">
          <Select id="status" name="status" defaultValue={job?.status ?? "draft"}>
            <option value="draft">Draft: only your team can see it</option>
            <option value="open">Open: accepting applications</option>
            <option value="closed">Closed: no new applications</option>
          </Select>
        </Field>
        <div className="flex gap-2 sm:ml-auto sm:self-end">
          <Link href="/recruit/jobs" className={buttonClass("ghost")}>Cancel</Link>
          <Button type="submit" variant="primary" loading={pending}>{job ? "Save changes" : "Create job"}</Button>
        </div>
      </Card>
    </form>
  );
}
