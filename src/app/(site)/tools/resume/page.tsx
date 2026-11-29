import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { isTemplate } from "@/lib/resumeDefaults";
import { aiConfigured } from "@/lib/server/ai";
import { getUser } from "@/lib/server/auth";
import { BuilderLoader } from "./BuilderLoader";

export const metadata: Metadata = { title: "Resume builder", description: "Build an ATS-friendly resume from a template and download it as a PDF." };

export default async function ResumePage() {
  const user = await getUser();
  const draft = user ? await db.query.resumeDrafts.findFirst({ where: eq(schema.resumeDrafts.userId, user.id) }) : null;
  return (
    <BuilderLoader
      initial={draft?.data ?? null}
      initialTemplate={draft && isTemplate(draft.template) ? draft.template : "classic"}
      signedIn={Boolean(user)}
      ai={aiConfigured()}
      defaultName={user?.name ?? ""}
      defaultEmail={user?.email ?? ""}
    />
  );
}
