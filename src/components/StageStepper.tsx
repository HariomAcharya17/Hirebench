import { Check, X } from "lucide-react";
import type { Stage } from "@/db/schema";
import { PIPELINE, STAGE_INFO } from "@/lib/stages";
import { cn } from "./ui";

/** Progress through the hiring steps. Skips coding when the role has none. */
export function StageStepper({ stage, hasCoding, compact }: { stage: Stage; hasCoding: boolean; compact?: boolean }) {
  const steps = PIPELINE.filter((s) => hasCoding || s !== "coding");
  const closed = stage === "rejected" || stage === "withdrawn";
  const current = stage === "hired" ? steps.length : steps.indexOf(stage);
  return (
    <ol className={cn("flex w-full items-center", compact ? "gap-1" : "gap-1.5")}>
      {steps.map((s, i) => {
        const done = i < current || stage === "hired";
        const active = i === current && !closed;
        return (
          <li key={s} className="flex min-w-0 flex-1 flex-col gap-1.5">
            <div className={cn("h-1.5 rounded-full", done ? "bg-good" : active ? "bg-accent" : closed && i === Math.max(0, current) ? "bg-bad" : "bg-surface-3")} />
            {!compact && (
              <span className={cn("flex items-center gap-1 truncate text-[11.5px]", active ? "font-medium text-text" : done ? "text-good" : "text-faint")}>
                {done && <Check className="size-3 shrink-0" />}
                {STAGE_INFO[s].label}
              </span>
            )}
          </li>
        );
      })}
      {closed && !compact && (
        <li className="ml-1 flex items-center gap-1 text-[11.5px] text-bad">
          <X className="size-3" /> {STAGE_INFO[stage].label}
        </li>
      )}
    </ol>
  );
}
