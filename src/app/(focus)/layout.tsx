import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";

// A quiet layout for the interview and coding round: no navigation to wander off into.
export default function FocusLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-4 px-4 sm:px-6">
          <Logo href="/dashboard" />
          <div className="ml-auto"><ThemeToggle /></div>
        </div>
      </header>
      <main className="flex flex-1 flex-col">{children}</main>
    </div>
  );
}
