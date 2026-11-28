import Link from "next/link";
import { Logo } from "./Logo";

export function SiteFooter() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 text-sm text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="space-y-2">
          <Logo />
          <p className="max-w-sm text-[13px]">Evidence-based hiring. AI does the legwork, people make the decisions.</p>
        </div>
        <nav className="flex flex-wrap gap-x-6 gap-y-2">
          <Link href="/jobs" className="hover:text-text">Open roles</Link>
          <Link href="/#how" className="hover:text-text">How it works</Link>
          <Link href="/#fair" className="hover:text-text">Fairness</Link>
          <Link href="/login" className="hover:text-text">Recruiter sign in</Link>
        </nav>
      </div>
    </footer>
  );
}
