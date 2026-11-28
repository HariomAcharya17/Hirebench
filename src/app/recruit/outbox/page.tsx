import { desc } from "drizzle-orm";
import { Inbox } from "lucide-react";
import type { Metadata } from "next";
import { Badge, Callout, Card, Empty, PageHeader } from "@/components/ui";
import { db, schema } from "@/db";
import { requireStaff } from "@/lib/server/auth";
import { timeAgo } from "@/lib/text";

export const metadata: Metadata = { title: "Outbox" };

export default async function Outbox() {
  await requireStaff();
  const mails = await db.select().from(schema.outbox).orderBy(desc(schema.outbox.createdAt)).limit(100);
  const smtp = Boolean(process.env.SMTP_HOST);
  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-8">
      <PageHeader title="Outbox" description="Every email Hirebench sent or tried to send to candidates." />
      {!smtp && (
        <Callout tone="warn" title="Email sending is off">
          No SMTP server is set up, so emails are saved here instead of being sent. Add SMTP settings to the environment to send them.
        </Callout>
      )}
      <Card className="divide-y divide-border">
        {mails.length === 0 ? (
          <Empty icon={<Inbox />} title="No emails yet">Invitations, updates and decisions will show up here.</Empty>
        ) : (
          mails.map((m) => (
            <details key={m.id} className="group">
              <summary className="flex cursor-pointer items-center gap-3 px-4 py-3 hover:bg-surface-2/60">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[14px] font-medium">{m.subject}</div>
                  <div className="truncate text-[12.5px] text-muted">To {m.to} · {timeAgo(m.createdAt)}</div>
                </div>
                <Badge tone={m.status === "sent" ? "good" : m.status === "failed" ? "bad" : "neutral"}>{m.status === "saved" ? "Not sent" : m.status}</Badge>
              </summary>
              <div className="border-t border-border bg-surface-2/40 px-4 py-3">
                {m.error && <p className="mb-2 text-[12.5px] text-bad">{m.error}</p>}
                <pre className="font-sans text-[13px] leading-relaxed whitespace-pre-wrap text-muted">{m.text}</pre>
              </div>
            </details>
          ))
        )}
      </Card>
    </div>
  );
}
