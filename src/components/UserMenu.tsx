"use client";

import { Briefcase, LayoutDashboard, LogOut, Search, Settings } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { logout } from "@/app/actions/auth";
import { Avatar, cn } from "./ui";

export function UserMenu({ name, email, staff }: { name: string; email: string; staff: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const item = "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-text hover:bg-surface-2 [&_svg]:size-4 [&_svg]:text-muted";

  return (
    <div className="relative" ref={ref}>
      <button type="button" onClick={() => setOpen((o) => !o)} className="flex items-center rounded-full ring-offset-2 ring-offset-bg transition hover:ring-2 hover:ring-border" aria-haspopup="menu" aria-expanded={open} aria-label="Account menu">
        <Avatar name={name} />
      </button>
      <div
        role="menu"
        className={cn(
          "absolute right-0 mt-2 w-64 origin-top-right rounded-xl border border-border bg-surface p-1.5 shadow-pop transition",
          open ? "scale-100 opacity-100" : "pointer-events-none scale-95 opacity-0",
        )}
      >
        <div className="px-2.5 pt-1.5 pb-2.5">
          <div className="truncate text-sm font-medium">{name}</div>
          <div className="truncate text-[12.5px] text-muted">{email}</div>
        </div>
        <div className="my-1 h-px bg-border" />
        {staff ? (
          <Link href="/recruit" className={item} onClick={() => setOpen(false)}>
            <LayoutDashboard /> Recruiter console
          </Link>
        ) : (
          <Link href="/dashboard" className={item} onClick={() => setOpen(false)}>
            <Briefcase /> My applications
          </Link>
        )}
        <Link href="/jobs" className={item} onClick={() => setOpen(false)}>
          <Search /> Browse jobs
        </Link>
        <Link href="/account" className={item} onClick={() => setOpen(false)}>
          <Settings /> Account settings
        </Link>
        <div className="my-1 h-px bg-border" />
        <form action={logout}>
          <button type="submit" className={item}>
            <LogOut /> Sign out
          </button>
        </form>
      </div>
    </div>
  );
}
