import { Building2 } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { getUser, isStaff } from "@/lib/server/auth";
import { Logo } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";
import { UserMenu } from "./UserMenu";
import { ButtonLink } from "./ui";

const NAV = [
  { href: "/jobs", label: "Find jobs" },
  { href: "/practice", label: "Mock interview" },
  { href: "/tools/ats", label: "ATS checker" },
  { href: "/tools/resume", label: "Resume builder" },
  { href: "/#how", label: "How hiring works" },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-bg/85 backdrop-blur-md supports-[backdrop-filter]:bg-bg/75">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-8 px-4 sm:px-6">
        <Logo />
        <nav className="hidden h-full items-stretch text-[14px] font-medium md:flex">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="flex items-center border-b-2 border-transparent px-3 text-muted transition-colors hover:border-text hover:text-text">
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <Link href="/login?next=/recruit" className="mr-2 hidden items-center gap-1.5 text-[13.5px] font-medium text-muted transition-colors hover:text-text lg:inline-flex">
            <Building2 className="size-4" /> For employers
          </Link>
          <ThemeToggle />
          <Suspense fallback={<div className="h-8 w-24" />}>
            <Account />
          </Suspense>
        </div>
      </div>
    </header>
  );
}

async function Account() {
  const user = await getUser();
  if (!user)
    return (
      <>
        <ButtonLink href="/login" variant="ghost" size="sm" className="px-3 text-text">
          Sign in
        </ButtonLink>
        <ButtonLink href="/signup" variant="primary" size="sm" className="px-4">
          Register
        </ButtonLink>
      </>
    );
  return (
    <>
      <ButtonLink href={isStaff(user) ? "/recruit" : "/dashboard"} variant="secondary" size="sm" className="hidden sm:inline-flex">
        {isStaff(user) ? "Recruiter console" : "My applications"}
      </ButtonLink>
      <UserMenu name={user.name} email={user.email} staff={isStaff(user)} />
    </>
  );
}
