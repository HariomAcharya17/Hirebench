import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import { AccountForms } from "./AccountForms";
import { Card, PageHeader } from "@/components/ui";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/server/auth";

export const metadata: Metadata = { title: "Account settings" };

export default async function AccountPage() {
  const u = await requireUser("/account");
  const row = await db.query.users.findFirst({ where: eq(schema.users.id, u.id), columns: { name: true, email: true, headline: true, role: true } });
  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <PageHeader title="Account settings" description={`Signed in as ${row?.email} · ${row?.role === "candidate" ? "Candidate" : row?.role === "admin" ? "Admin" : "Recruiter"}`} />
      <Card className="mt-8 p-6">
        <AccountForms name={row?.name ?? ""} headline={row?.headline ?? ""} />
      </Card>
    </div>
  );
}
