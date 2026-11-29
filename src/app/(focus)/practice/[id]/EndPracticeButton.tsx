"use client";

import { Square } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { endPractice } from "@/app/actions/practice";

export function EndPracticeButton({ id }: { id: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        if (!confirm("End the mock interview now? Your feedback report will cover the questions you've answered.")) return;
        start(async () => {
          const r = await endPractice(id);
          if (!r.ok) toast.error(r.error);
          else router.refresh();
        });
      }}
      className="flex items-center gap-1.5 rounded-md bg-white/6 px-2.5 py-1 text-[12.5px] font-medium text-white/80 transition-colors hover:bg-white/12 disabled:opacity-50"
    >
      <Square className="size-3" /> {pending ? "Ending…" : "End"}
    </button>
  );
}
