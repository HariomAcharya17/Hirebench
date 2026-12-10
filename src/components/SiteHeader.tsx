import { Building2 } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { getUser, isStaff } from "@/lib/server/auth";
import { Logo } from "./Logo";
import { DesktopNav, MobileNav } from "./SiteNav";
import { ThemeToggle } from "./ThemeToggle";
import { UserMenu } from "./UserMenu";
import { ButtonLink } from "./ui";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-surface/95 backdrop-blur supports-[backdrop-filter]:bg-surface/85">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-2 px-4 sm:px-6 md:gap-6">
        <MobileNav />
        <Logo />
        <DesktopNav />
        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
          <Link href="/login?next=/recruit" className="mr-1 hidden items-center gap-1.5 rounded-full px-3 py-2 text-[14px] font-medium text-muted transition-colors hover:bg-surface-3 hover:text-text lg:inline-flex">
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
        <ButtonLink href="/login" variant="ghost" size="sm" className="max-sm:hidden">
          Sign in
        </ButtonLink>
        <ButtonLink href="/signup" variant="primary" size="sm">
          Get started
        </ButtonLink>
      </>
    );
  return (
    <>
      <ButtonLink href={isStaff(user) ? "/recruit" : "/dashboard"} variant="secondary" size="sm" className="max-sm:hidden">
        {isStaff(user) ? "Recruiter console" : "My applications"}
      </ButtonLink>
      <UserMenu name={user.name} email={user.email} staff={isStaff(user)} />
    </>
  );
}
