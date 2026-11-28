import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/AuthForm";
import { Card } from "@/components/ui";
import { getUser, isStaff } from "@/lib/server/auth";

export const metadata: Metadata = { title: "Create your account" };

export default async function Page({ searchParams }: PageProps<"/signup">) {
  const next = (await searchParams).next;
  const nextPath = typeof next === "string" && next.startsWith("/") && !next.startsWith("//") ? next : undefined;
  const user = await getUser();
  if (user) redirect(nextPath ?? (isStaff(user) ? "/recruit" : "/dashboard"));
  return (
    <div className="mx-auto flex max-w-md flex-col px-4 py-16 sm:py-24">
      <h1 className="text-center text-3xl font-semibold tracking-tight">Create your account</h1>
      <p className="mt-2 text-center text-muted">Apply to roles, take your interview, and track every step in one place.</p>
      <Card className="mt-8 p-6 shadow-pop">
        <AuthForm mode="signup" next={nextPath} />
      </Card>
    </div>
  );
}
