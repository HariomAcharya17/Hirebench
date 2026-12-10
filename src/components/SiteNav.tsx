"use client";

import { Building2, Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { cn } from "./ui";

export const NAV = [
  { href: "/jobs", label: "Jobs" },
  { href: "/practice", label: "Mock interview" },
  { href: "/tools/ats", label: "ATS checker" },
  { href: "/tools/resume", label: "Resume builder" },
  { href: "/#how", label: "How it works" },
];

const isActive = (path: string, href: string) => !href.includes("#") && (path === href || path.startsWith(`${href}/`));

/** Desktop tabs with a blue underline on the current page. */
export function DesktopNav() {
  const path = usePathname();
  return (
    <nav className="hidden h-full items-stretch text-[14px] md:flex" aria-label="Main">
      {NAV.map((n) => {
        const active = isActive(path, n.href);
        return (
          <Link
            key={n.href}
            href={n.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative flex items-center px-3 font-medium transition-colors",
              active ? "text-accent-text" : "text-muted hover:text-text",
            )}
          >
            {n.label}
            <span className={cn("absolute inset-x-3 bottom-0 h-[3px] rounded-t-full bg-accent transition-opacity", active ? "opacity-100" : "opacity-0")} />
          </Link>
        );
      })}
    </nav>
  );
}

/** Menu button and slide-down panel for phones. */
export function MobileNav() {
  const path = usePathname();
  // The menu remembers the page it was opened on, so it closes itself after navigation.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === path;
  const setOpen = (v: boolean | ((o: boolean) => boolean)) => setOpenOn((typeof v === "function" ? v(open) : v) ? path : null);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpenOn(null);
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [open]);
  return (
    <div className="md:hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={open ? "Close menu" : "Open menu"}
        className="-ml-2 grid size-10 place-items-center rounded-full text-muted transition hover:bg-surface-3 hover:text-text [&_svg]:size-5"
      >
        {open ? <X /> : <Menu />}
      </button>
      <div
        className={cn(
          "fixed inset-x-0 top-16 z-40 border-b border-border bg-surface px-3 pt-2 pb-4 shadow-pop transition duration-200",
          open ? "translate-y-0 opacity-100" : "pointer-events-none -translate-y-2 opacity-0",
        )}
      >
        <nav className="flex flex-col" aria-label="Main">
          {NAV.map((n) => {
            const active = isActive(path, n.href);
            return (
              <Link
                key={n.href}
                href={n.href}
                onClick={() => setOpen(false)}
                className={cn(
                  "rounded-full px-4 py-3 text-[15px] font-medium",
                  active ? "bg-accent-soft text-accent-text" : "text-text hover:bg-surface-2",
                )}
              >
                {n.label}
              </Link>
            );
          })}
          <Link href="/login?next=/recruit" onClick={() => setOpen(false)} className="mt-1 flex items-center gap-2 rounded-full px-4 py-3 text-[15px] font-medium text-muted hover:bg-surface-2">
            <Building2 className="size-4" /> For employers
          </Link>
        </nav>
      </div>
    </div>
  );
}
