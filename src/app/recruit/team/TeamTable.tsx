"use client";

import { Check, Pencil, Search, Trash2, UserPlus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { createUser, deleteUser, setUserRole, updateUser } from "@/app/actions/recruit";
import { Avatar, Badge, Button, Card, Field, Input, Select } from "@/components/ui";
import { timeAgo } from "@/lib/text";

type Role = "candidate" | "recruiter" | "admin";
interface Row {
  id: string;
  name: string;
  email: string;
  role: Role;
  createdAt: string;
  applications: number;
}

export function TeamTable({ users, meId }: { users: Row[]; meId: string }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [roleFilter, setRoleFilter] = useState<"" | Role>("");
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [deleting, setDeleting] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [form, setForm] = useState({ name: "", email: "", role: "recruiter" as Role, password: "" });

  const shown = useMemo(
    () => users.filter((u) => (!roleFilter || u.role === roleFilter) && (!q || `${u.name} ${u.email}`.toLowerCase().includes(q.toLowerCase()))),
    [users, q, roleFilter],
  );

  const run = (fn: () => Promise<{ ok: boolean; message?: string; error?: string }>, after?: () => void) =>
    start(async () => {
      const r = await fn();
      if (r.ok) {
        toast.success(r.message ?? "Done");
        after?.();
        router.refresh();
      } else toast.error(r.error);
    });

  const genPassword = () => {
    const a = new Uint8Array(12);
    crypto.getRandomValues(a);
    setForm((f) => ({ ...f, password: btoa(String.fromCharCode(...a)).replace(/[+/=]/g, "").slice(0, 14) + "7!" }));
  };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 border-b border-border p-3">
        <label className="relative min-w-52 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-faint" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search people" className="pl-9" aria-label="Search people" />
        </label>
        <Select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value as "" | Role)} className="w-40" aria-label="Role filter">
          <option value="">All roles</option>
          <option value="admin">Admins</option>
          <option value="recruiter">Recruiters</option>
          <option value="candidate">Candidates</option>
        </Select>
        <Button variant="primary" icon={<UserPlus />} onClick={() => setAdding((a) => !a)}>Add person</Button>
      </div>

      {adding && (
        <Card className="m-3 grid gap-3 p-4 shadow-none sm:grid-cols-2 lg:grid-cols-[1fr_1fr_150px_1fr_auto] lg:items-end">
          <Field label="Name" htmlFor="nu-name"><Input id="nu-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          <Field label="Email" htmlFor="nu-email"><Input id="nu-email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
          <Field label="Role" htmlFor="nu-role">
            <Select id="nu-role" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
              <option value="recruiter">Recruiter</option>
              <option value="admin">Admin</option>
              <option value="candidate">Candidate</option>
            </Select>
          </Field>
          <Field label="Temporary password" htmlFor="nu-pw">
            <div className="flex gap-1.5">
              <Input id="nu-pw" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="font-mono" />
              <Button onClick={genPassword} title="Generate">Generate</Button>
            </div>
          </Field>
          <Button variant="primary" loading={pending} onClick={() => run(() => createUser(form), () => { setAdding(false); setForm({ name: "", email: "", role: "recruiter", password: "" }); })}>Create</Button>
        </Card>
      )}

      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-[13.5px]">
          <thead className="border-b border-border bg-surface-2/60 text-[12px] text-muted">
            <tr>
              <th className="px-4 py-2.5 font-medium">Person</th>
              <th className="px-3 py-2.5 font-medium">Role</th>
              <th className="px-3 py-2.5 font-medium">Applications</th>
              <th className="px-3 py-2.5 font-medium">Joined</th>
              <th className="px-4 py-2.5 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {shown.map((u) => {
              const me = u.id === meId;
              return (
                <tr key={u.id} className="hover:bg-surface-2/50">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <Avatar name={u.name} />
                      {editing === u.id ? (
                        <div className="flex items-center gap-1.5">
                          <Input value={editName} onChange={(e) => setEditName(e.target.value)} className="h-8 w-48" autoFocus />
                          <Button size="sm" variant="primary" icon={<Check />} loading={pending} onClick={() => run(() => updateUser(u.id, { name: editName }), () => setEditing(null))} aria-label="Save name" />
                          <Button size="sm" variant="ghost" icon={<X />} onClick={() => setEditing(null)} aria-label="Cancel" />
                        </div>
                      ) : (
                        <div className="min-w-0">
                          <div className="font-medium">{u.name}{me && <span className="ml-1.5 text-[12px] font-normal text-faint">(you)</span>}</div>
                          <div className="truncate text-[12.5px] text-muted">{u.email}</div>
                        </div>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    {me ? (
                      <Badge tone="accent">Admin</Badge>
                    ) : (
                      <Select value={u.role} onChange={(e) => run(() => setUserRole(u.id, e.target.value as Role))} className="h-8 w-36 text-[13px]" aria-label={`Role for ${u.name}`} disabled={pending}>
                        <option value="candidate">Candidate</option>
                        <option value="recruiter">Recruiter</option>
                        <option value="admin">Admin</option>
                      </Select>
                    )}
                  </td>
                  <td className="px-3 py-3 tabular-nums">{u.applications}</td>
                  <td className="px-3 py-3 text-[12.5px] text-muted">{timeAgo(u.createdAt)}</td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <Button size="sm" variant="ghost" icon={<Pencil />} onClick={() => { setEditing(u.id); setEditName(u.name); }} aria-label={`Edit ${u.name}`} />
                      {!me &&
                        (deleting === u.id ? (
                          <>
                            <Button size="sm" variant="danger" loading={pending} onClick={() => run(() => deleteUser(u.id), () => setDeleting(null))}>
                              Delete{u.applications ? ` + ${u.applications} applications` : ""}
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => setDeleting(null)}>Cancel</Button>
                          </>
                        ) : (
                          <Button size="sm" variant="ghost" icon={<Trash2 />} onClick={() => setDeleting(u.id)} aria-label={`Delete ${u.name}`} />
                        ))}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {shown.length === 0 && <p className="p-8 text-center text-[13px] text-muted">No one matches.</p>}
      </div>
    </div>
  );
}
