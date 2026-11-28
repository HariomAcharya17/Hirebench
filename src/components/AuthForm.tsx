"use client";

import { AlertCircle, Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import { useActionState, useState } from "react";
import { login, signup, type FormState } from "@/app/actions/auth";
import { Button, Callout, Field, Input } from "./ui";

export function AuthForm({ mode, next }: { mode: "login" | "signup"; next?: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(mode === "login" ? login : signup, undefined);
  const [show, setShow] = useState(false);
  const q = next ? `?next=${encodeURIComponent(next)}` : "";

  return (
    <form action={action} className="space-y-4">
      {next && <input type="hidden" name="next" value={next} />}
      {mode === "signup" && (
        <Field label="Full name" htmlFor="name">
          <Input id="name" name="name" autoComplete="name" required defaultValue={state?.fields?.name} placeholder="Priya Sharma" />
        </Field>
      )}
      <Field label="Email" htmlFor="email">
        <Input id="email" name="email" type="email" autoComplete="email" required defaultValue={state?.fields?.email} placeholder="you@example.com" />
      </Field>
      <Field label="Password" htmlFor="password" hint={mode === "signup" ? "At least 10 characters, with a number or symbol." : undefined}>
        <div className="relative">
          <Input id="password" name="password" type={show ? "text" : "password"} autoComplete={mode === "login" ? "current-password" : "new-password"} required minLength={mode === "signup" ? 10 : 1} className="pr-10" />
          <button type="button" onClick={() => setShow((s) => !s)} className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-1.5 text-faint hover:text-text" aria-label={show ? "Hide password" : "Show password"}>
            {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
      </Field>
      {state?.error && <Callout tone="bad" icon={<AlertCircle />}>{state.error}</Callout>}
      <Button type="submit" variant="primary" size="lg" className="w-full" loading={pending}>
        {mode === "login" ? "Sign in" : "Create account"}
      </Button>
      <p className="text-center text-[13.5px] text-muted">
        {mode === "login" ? (
          <>New here? <Link href={`/signup${q}`} className="font-medium text-accent hover:underline">Create an account</Link></>
        ) : (
          <>Already have an account? <Link href={`/login${q}`} className="font-medium text-accent hover:underline">Sign in</Link></>
        )}
      </p>
    </form>
  );
}
