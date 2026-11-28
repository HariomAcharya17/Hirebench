"use client";

import { AlertCircle, Clock, Code2, EyeOff, Save, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { beginCoding } from "@/app/actions/coding";
import { Badge, Button, Callout, Card } from "@/components/ui";

export function CodingLobby({ applicationId, job, problems }: { applicationId: string; job: { title: string; company: string; minutes: number }; problems: { title: string; difficulty: string }[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const rules = [
    { icon: Clock, text: `${job.minutes} minutes for ${problems.length} problems. The timer runs on our server from the moment you start.` },
    { icon: Code2, text: "Write in JavaScript or Python. “Run” checks the examples; “Submit” runs hidden tests too. Your best submission counts." },
    { icon: EyeOff, text: "Hidden tests include edge cases and large inputs, so efficient solutions matter. Their inputs stay hidden." },
    { icon: Save, text: "Drafts save automatically, so a refresh or a dropped connection won't lose your work." },
    { icon: ShieldCheck, text: "Write your own code. Paste and tab-switch counts are shared with the hiring team." },
  ];
  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-12 sm:py-16">
      <div className="text-[13px] text-muted">{job.company} · {job.title}</div>
      <h1 className="mt-1 text-3xl font-semibold tracking-tight">Coding round</h1>
      <div className="mt-4 flex flex-wrap gap-2">
        {problems.map((p) => (
          <Badge key={p.title} tone={p.difficulty === "Easy" ? "good" : "warn"}>{p.title} · {p.difficulty}</Badge>
        ))}
      </div>
      <Card className="mt-8 divide-y divide-border">
        {rules.map((r) => (
          <div key={r.text} className="flex gap-3.5 p-4">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent-text"><r.icon className="size-4" /></span>
            <p className="pt-1.5 text-[14px] leading-relaxed">{r.text}</p>
          </div>
        ))}
      </Card>
      {error && <Callout tone="bad" icon={<AlertCircle />} className="mt-4">{error}</Callout>}
      <div className="mt-8 flex justify-center">
        <Button
          variant="primary"
          size="lg"
          className="w-full sm:w-auto sm:min-w-64"
          loading={pending}
          onClick={() =>
            start(async () => {
              const r = await beginCoding(applicationId);
              if (!r.ok) setError(r.error);
              else router.refresh();
            })
          }
        >
          Start the coding round
        </Button>
      </div>
    </div>
  );
}
