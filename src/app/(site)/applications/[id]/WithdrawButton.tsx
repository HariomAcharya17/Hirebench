"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { withdrawApplication } from "@/app/actions/apply";
import { Button } from "@/components/ui";

export function WithdrawButton({ applicationId }: { applicationId: string }) {
  const [confirm, setConfirm] = useState(false);
  const [pending, start] = useTransition();
  if (!confirm)
    return (
      <button type="button" onClick={() => setConfirm(true)} className="text-[13px] text-muted underline-offset-2 hover:text-bad hover:underline">
        Withdraw application
      </button>
    );
  return (
    <div className="rounded-xl border border-border p-3 text-[13px]">
      <p className="text-muted">Withdraw? You can&apos;t undo this or apply to this role again.</p>
      <div className="mt-3 flex gap-2">
        <Button
          size="sm"
          variant="danger"
          loading={pending}
          onClick={() =>
            start(async () => {
              try {
                await withdrawApplication(applicationId);
                toast.success("Application withdrawn.");
              } catch {
                toast.error("Couldn't withdraw. Try again.");
              }
              setConfirm(false);
            })
          }
        >
          Withdraw
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setConfirm(false)}>Keep it</Button>
      </div>
    </div>
  );
}
