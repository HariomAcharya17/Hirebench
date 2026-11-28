import Link from "next/link";
import { cn } from "./ui";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn("size-7", className)} aria-hidden>
      <rect width="64" height="64" rx="16" fill="var(--accent)" />
      <path d="M18 20v24M46 20v24M18 32h28" stroke="var(--surface)" strokeWidth="6" strokeLinecap="round" />
      <circle cx="46" cy="14" r="5" fill="#86efac" />
    </svg>
  );
}

export function Logo({ href = "/", className }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={cn("flex items-center gap-2 font-semibold tracking-tight", className)}>
      <LogoMark />
      <span className="text-[17px]">Hirebench</span>
    </Link>
  );
}
