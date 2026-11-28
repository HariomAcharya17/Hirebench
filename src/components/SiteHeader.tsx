import Link from "next/link";
import { Suspense } from "react";
import { getUser, isStaff } from "@/lib/server/auth";
import { Logo } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";
import { UserMenu } from "./UserMenu";
import { ButtonLink } from "./ui";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-bg/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4 sm:px-6">
        <Logo />
        <nav className="hidden items-center gap-1 text-sm sm:flex">
          <Link href="/jobs" className="rounded-lg px-3 py-1.5 text-muted transition hover:bg-surface-2 hover:text-text">
            Jobs
          </Link>
          <Link href="/#how" className="rounded-lg px-3 py-1.5 text-muted transition hover:bg-surface-2 hover:text-text">
            How it works
          </Link>
          <Link href="/#fair" className="rounded-lg px-3 py-1.5 text-muted transition hover:bg-surface-2 hover:text-text">
            Fairness
          </Link>
        </nav>
        <div className="ml-auto flex items-center gap-2">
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
        <ButtonLink href="/login" variant="ghost" size="sm">
          Sign in
        </ButtonLink>
        <ButtonLink href="/signup" variant="primary" size="sm">
          Get started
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
