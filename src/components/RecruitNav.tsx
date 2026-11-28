"use client";

import { Briefcase, ExternalLink, Inbox, LayoutDashboard, Users, UsersRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "./ui";

export function RecruitNav({ admin }: { admin: boolean }) {
  const path = usePathname();
  const items = [
    { href: "/recruit", label: "Overview", icon: LayoutDashboard, exact: true },
    { href: "/recruit/candidates", label: "Candidates", icon: Users },
    { href: "/recruit/jobs", label: "Jobs", icon: Briefcase },
    ...(admin ? [{ href: "/recruit/team", label: "Team", icon: UsersRound }] : []),
    { href: "/recruit/outbox", label: "Outbox", icon: Inbox },
  ];
  return (
    <nav className="flex gap-1 overflow-x-auto px-3 pb-2 lg:flex-col lg:pb-0">
      {items.map((it) => {
        const active = it.exact ? path === it.href : path.startsWith(it.href);
        return (
          <Link
            key={it.href}
            href={it.href}
            className={cn(
              "flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13.5px] whitespace-nowrap transition [&_svg]:size-4",
              active ? "bg-accent-soft font-medium text-accent-text" : "text-muted hover:bg-surface-2 hover:text-text",
            )}
          >
            <it.icon /> {it.label}
          </Link>
        );
      })}
      <Link href="/jobs" className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13.5px] whitespace-nowrap text-muted hover:bg-surface-2 hover:text-text lg:mt-4 [&_svg]:size-4">
        <ExternalLink /> Public job board
      </Link>
    </nav>
  );
}
