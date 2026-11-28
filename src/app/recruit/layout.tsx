import { Logo } from "@/components/Logo";
import { RecruitNav } from "@/components/RecruitNav";
import { ThemeToggle } from "@/components/ThemeToggle";
import { UserMenu } from "@/components/UserMenu";
import { requireStaff } from "@/lib/server/auth";

export default async function RecruitLayout({ children }: LayoutProps<"/recruit">) {
  const user = await requireStaff();
  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      <aside className="border-b border-border bg-surface lg:sticky lg:top-0 lg:h-dvh lg:w-60 lg:shrink-0 lg:border-r lg:border-b-0">
        <div className="flex h-14 items-center gap-2 px-4 lg:h-16">
          <Logo href="/recruit" />
          <div className="ml-auto flex items-center gap-1 lg:hidden">
            <ThemeToggle />
            <UserMenu name={user.name} email={user.email} staff />
          </div>
        </div>
        <RecruitNav admin={user.role === "admin"} />
        <div className="absolute bottom-0 hidden w-60 items-center gap-2 border-t border-border p-3 lg:flex">
          <UserMenu name={user.name} email={user.email} staff />
          <div className="min-w-0 flex-1">
            <div className="truncate text-[13px] font-medium">{user.name}</div>
            <div className="text-[11.5px] text-muted capitalize">{user.role}</div>
          </div>
          <ThemeToggle />
        </div>
      </aside>
      <main className="min-w-0 flex-1">{children}</main>
    </div>
  );
}
