"use client";
import { useActionState } from "react";
import { btn, Field, input, Notice } from "@/components/ui";
import { signIn, type LoginState } from "./actions";

export function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(signIn, {});
  return (
    <form action={action} className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2">
        <button name="demo" value="admin" disabled={pending} className="group rounded-xl border border-line bg-card p-4 text-left transition hover:border-leaf hover:shadow-sm disabled:opacity-60">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-leaf">Demo</div>
          <div className="mt-1 font-semibold">Clinic owner</div>
          <div className="mt-0.5 text-xs text-muted">Admin. Edits items and reorder levels.</div>
        </button>
        <button name="demo" value="staff" disabled={pending} className="group rounded-xl border border-line bg-card p-4 text-left transition hover:border-leaf hover:shadow-sm disabled:opacity-60">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-leaf">Demo</div>
          <div className="mt-1 font-semibold">Pharmacist</div>
          <div className="mt-0.5 text-xs text-muted">Staff. Receives and dispenses stock.</div>
        </button>
      </div>

      <div className="flex items-center gap-3 text-xs text-muted">
        <span className="h-px flex-1 bg-line" /> or sign in <span className="h-px flex-1 bg-line" />
      </div>

      <div className="space-y-4">
        <Field label="Email">
          <input name="email" type="email" autoComplete="email" className={input} placeholder="you@clinic.com" />
        </Field>
        <Field label="Password">
          <input name="password" type="password" autoComplete="current-password" className={input} />
        </Field>
        {state.error && <Notice tone="error">{state.error}</Notice>}
        <button className={`${btn.primary} w-full`} disabled={pending}>
          {pending ? "Signing in…" : "Sign in"}
        </button>
      </div>
    </form>
  );
}
