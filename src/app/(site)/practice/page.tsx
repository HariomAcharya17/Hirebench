import { ArrowRight, History } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Badge, Card, PageHeader } from "@/components/ui";
import { getUser } from "@/lib/server/auth";
import { aiConfigured } from "@/lib/server/ai";
import { hasResume, listPractice } from "@/lib/server/practice";
import { timeAgo } from "@/lib/text";
import { PracticeSetup } from "./PracticeSetup";

export const metadata: Metadata = { title: "Mock interview", description: "Practise a realistic AI interview for your target role and get a feedback report." };

export default async function PracticePage() {
  const user = await getUser();
  const [sessions, resume] = user ? await Promise.all([listPractice(user.id), hasResume(user.id)]) : [[], false];
  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-10 sm:px-6">
      <PageHeader
        eyebrow="Career tools"
        title="Mock interview"
        description="Pick a role and talk with Ava, our AI interviewer, just like a real round. You get a scored feedback report with tips for every answer."
      />
      <PracticeSetup signedIn={Boolean(user)} hasResume={resume} ai={aiConfigured()} />
      {sessions.length > 0 && (
        <section>
          <h2 className="mb-3 flex items-center gap-2 text-[12px] font-semibold tracking-[0.08em] text-muted uppercase"><History className="size-4" /> Your mock interviews</h2>
          <Card className="divide-y divide-border">
            {sessions.map((s) => (
              <Link key={s.id} href={`/practice/${s.id}`} className="flex items-center gap-4 px-4 py-3 transition-colors hover:bg-surface-2/60">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[14px] font-medium">{s.roleTitle}</div>
                  <div className="text-[12.5px] text-muted capitalize">{s.level} level · {timeAgo(s.startedAt)}</div>
                </div>
                {s.status === "active" ? <Badge tone="warn" dot>In progress</Badge> : s.score != null ? <Badge tone={s.score >= 7 ? "good" : s.score >= 5 ? "warn" : "bad"}>{s.score}/10</Badge> : <Badge>Report ready</Badge>}
                <ArrowRight className="size-4 text-faint" />
              </Link>
            ))}
          </Card>
        </section>
      )}
    </div>
  );
}
