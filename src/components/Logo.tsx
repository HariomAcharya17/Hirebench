import Link from "next/link";
import { cn } from "./ui";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn("size-8", className)} aria-hidden>
      <rect width="64" height="64" rx="16" fill="#1a73e8" />
      <path d="M21 19v26M43 19v26M21 32h22" stroke="#ffffff" strokeWidth="6.5" strokeLinecap="round" />
      <circle cx="47" cy="16" r="5" fill="#ffffff" />
    </svg>
  );
}

export function Logo({ href = "/", className }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={cn("flex shrink-0 items-center gap-2", className)} aria-label="Hirebench Careers home">
      <LogoMark />
      <span className="text-[20px] leading-none tracking-tight">
        <span className="font-medium">Hirebench</span> <span className="hidden text-muted min-[400px]:inline">Careers</span>
      </span>
    </Link>
  );
}
