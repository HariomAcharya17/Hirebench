"use client";

import { useActionState } from "react";
import { changePassword, updateProfile, type FormState } from "@/app/actions/auth";
import { Button, Callout, Field, Input } from "@/components/ui";

export function AccountForms({ name, headline }: { name: string; headline: string }) {
  const [p, profileAction, p1] = useActionState<FormState, FormData>(updateProfile, undefined);
  const [w, pwAction, p2] = useActionState<FormState, FormData>(changePassword, undefined);
  return (
    <div className="space-y-10">
      <form action={profileAction} className="space-y-4">
        <h2 className="font-semibold">Profile</h2>
        <Field label="Full name" htmlFor="name"><Input id="name" name="name" defaultValue={name} required /></Field>
        <Field label="Headline" htmlFor="headline" hint="Optional, for example “Frontend developer”."><Input id="headline" name="headline" defaultValue={headline} maxLength={120} /></Field>
        {p?.error && <Callout tone="bad">{p.error}</Callout>}
        {p?.ok && <Callout tone="good">{p.ok}</Callout>}
        <Button type="submit" variant="primary" loading={p1}>Save profile</Button>
      </form>
      <form action={pwAction} className="space-y-4 border-t border-border pt-8">
        <h2 className="font-semibold">Password</h2>
        <Field label="Current password" htmlFor="current"><Input id="current" name="current" type="password" autoComplete="current-password" required /></Field>
        <Field label="New password" htmlFor="next" hint="At least 10 characters, with a number or symbol."><Input id="next" name="next" type="password" autoComplete="new-password" required minLength={10} /></Field>
        {w?.error && <Callout tone="bad">{w.error}</Callout>}
        {w?.ok && <Callout tone="good">{w.ok}</Callout>}
        <Button type="submit" loading={p2}>Change password</Button>
      </form>
    </div>
  );
}
