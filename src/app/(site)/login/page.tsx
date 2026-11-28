import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/AuthForm";
import { Card } from "@/components/ui";
import { getUser, isStaff } from "@/lib/server/auth";

export const metadata: Metadata = { title: "Welcome back" };

export default async function Page({ searchParams }: PageProps<"/login">) {
  const next = (await searchParams).next;
  const nextPath = typeof next === "string" && next.startsWith("/") && !next.startsWith("//") ? next : undefined;
  const user = await getUser();
  if (user) redirect(nextPath ?? (isStaff(user) ? "/recruit" : "/dashboard"));
  return (
    <div className="mx-auto flex max-w-md flex-col px-4 py-16 sm:py-24">
      <h1 className="text-center text-3xl font-semibold tracking-tight">Welcome back</h1>
      <p className="mt-2 text-center text-muted">Sign in to continue your applications or open the recruiter console.</p>
      <Card className="mt-8 p-6 shadow-pop">
        <AuthForm mode="login" next={nextPath} />
      </Card>
    </div>
  );
}
