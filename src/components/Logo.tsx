import Link from "next/link";
import { cn } from "./ui";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn("size-8", className)} aria-hidden>
      <rect width="64" height="64" rx="14" fill="var(--highlight)" />
      <path d="M19 18v28M45 18v28M19 32h26" stroke="#fffefc" strokeWidth="6.5" strokeLinecap="round" />
      <circle cx="45" cy="13" r="5" fill="#1d1c1a" />
    </svg>
  );
}

export function Logo({ href = "/", className }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={cn("flex shrink-0 items-center gap-2.5", className)}>
      <LogoMark />
      <span className="leading-none">
        <span className="block font-display text-[21px] tracking-tight">Hirebench</span>
        <span className="block text-[10.5px] font-semibold tracking-[0.14em] text-muted uppercase">Careers</span>
      </span>
    </Link>
  );
}
