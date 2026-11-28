"use client";

import { Copy, ExternalLink, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { deleteJob, duplicateJob, setJobStatus } from "@/app/actions/recruit";
import { Button, buttonClass, cn } from "@/components/ui";

export function JobRowActions({ id, slug, status, applicants, admin }: { id: string; slug: string; status: "draft" | "open" | "closed"; applicants: number; admin: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [pending, start] = useTransition();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && (setOpen(false), setConfirm(false));
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const act = (fn: () => Promise<{ ok: boolean; message?: string; error?: string }>) =>
    start(async () => {
      const r = await fn();
      if (r.ok) {
        toast.success(r.message ?? "Done");
        setOpen(false);
        setConfirm(false);
        router.refresh();
      } else toast.error(r.error);
    });

  const item = "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[13px] hover:bg-surface-2 [&_svg]:size-4 [&_svg]:text-muted";
  return (
    <div className="flex items-center justify-end gap-1.5" ref={ref}>
      {status === "open" ? (
        <Button size="sm" variant="ghost" loading={pending} onClick={() => act(() => setJobStatus(id, "closed"))}>Close</Button>
      ) : (
        <Button size="sm" variant="soft" loading={pending} onClick={() => act(() => setJobStatus(id, "open"))}>Publish</Button>
      )}
      <Link href={`/recruit/jobs/${id}`} className={buttonClass("secondary", "sm")}><Pencil /> Edit</Link>
      <div className="relative">
        <button type="button" onClick={() => setOpen((o) => !o)} className={buttonClass("ghost", "sm", "w-8 px-0")} aria-label="More actions" aria-expanded={open}>
          <MoreHorizontal />
        </button>
        {open && (
          <div className="absolute right-0 z-20 mt-1 w-56 rounded-xl border border-border bg-surface p-1.5 shadow-pop" role="menu">
            <a href={`/jobs/${slug}`} target="_blank" className={item}><ExternalLink /> View public page</a>
            <button className={item} onClick={() => act(() => duplicateJob(id))}><Copy /> Duplicate as draft</button>
            {status !== "draft" && <button className={item} onClick={() => act(() => setJobStatus(id, "draft"))}><Pencil /> Move to drafts</button>}
            <div className="my-1 h-px bg-border" />
            {!confirm ? (
              <button className={cn(item, "text-bad [&_svg]:text-bad")} onClick={() => setConfirm(true)}><Trash2 /> Delete job</button>
            ) : (
              <div className="space-y-2 p-2 text-[12.5px]">
                <p className="text-muted">
                  {applicants > 0 ? (admin ? `This also deletes ${applicants} applications. This can't be undone.` : `${applicants} people applied. Only an admin can delete it.`) : "Delete this job permanently?"}
                </p>
                <Button size="sm" variant="danger" className="w-full" loading={pending} disabled={applicants > 0 && !admin} onClick={() => act(() => deleteJob(id))}>Delete permanently</Button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
