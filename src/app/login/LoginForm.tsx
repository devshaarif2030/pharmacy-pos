"use client";
import { useActionState } from "react";
import { IconArrow } from "@/components/icons";
import { btn, Field, input, Notice } from "@/components/ui";
import { signIn, type LoginState } from "./actions";

const demos = [
  { value: "owner", title: "Owner", text: "Everything: prices, discounts, returns, reports." },
  { value: "cashier", title: "Cashier", text: "Counter billing. 5% discount limit." },
  { value: "store", title: "Store keeper", text: "Receives stock, counts and reorders." },
];

export function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(signIn, {});
  return (
    <form action={action} className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-3">
        {demos.map((d) => (
          <button key={d.value} name="demo" value={d.value} disabled={pending}
            className="group rounded-2xl border border-line p-4 text-left transition hover:border-ink hover:bg-paper/60 disabled:opacity-60">
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-maroon-soft px-2 py-0.5 text-[11px] font-medium text-maroon">Demo</span>
              <IconArrow className="h-4 w-4 text-muted transition group-hover:translate-x-0.5 group-hover:text-ink" />
            </div>
            <div className="mt-3 font-semibold">{d.title}</div>
            <div className="mt-0.5 text-sm text-muted">{d.text}</div>
          </button>
        ))}
      </div>

      <div className="flex items-center gap-3 text-sm text-muted">
        <span className="h-px flex-1 bg-line" /> or with email <span className="h-px flex-1 bg-line" />
      </div>

      <div className="space-y-5">
        <Field label="Email"><input name="email" type="email" autoComplete="email" className={input} placeholder="you@clinic.com" /></Field>
        <Field label="Password"><input name="password" type="password" autoComplete="current-password" className={input} /></Field>
        {state.error && <Notice tone="error">{state.error}</Notice>}
        <button className={`${btn.primary} h-12 w-full`} disabled={pending}>
          {pending ? "Signing in…" : <>Sign in <IconArrow className="h-4 w-4" /></>}
        </button>
      </div>
    </form>
  );
}
