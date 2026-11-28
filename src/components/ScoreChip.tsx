import { cn } from "./ui";

/** Compact score label coloured by how strong it is. */
export function ScoreChip({ value, max = 100, className }: { value: number | null | undefined; max?: number; className?: string }) {
  if (value == null) return <span className={cn("text-faint tabular-nums", className)}>–</span>;
  const pct = value / max;
  return (
    <span className={cn("inline-flex min-w-9 justify-center rounded-md px-1.5 py-0.5 text-[12.5px] font-medium tabular-nums", pct >= 0.7 ? "bg-good-soft text-good" : pct >= 0.5 ? "bg-warn-soft text-warn" : "bg-bad-soft text-bad", className)}>
      {max === 10 ? value.toFixed(1) : Math.round(value)}
    </span>
  );
}
