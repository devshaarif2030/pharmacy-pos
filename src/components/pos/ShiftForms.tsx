"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { closeShift, openShift } from "@/app/(app)/pos/actions";
import { btn, Card, Field, input, Notice } from "@/components/ui";
import { money } from "@/lib/format";

export function OpenShiftCard() {
  const router = useRouter();
  const [cash, setCash] = useState("5000");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return (
    <Card className="p-8">
      <span className="rounded-full bg-maroon-soft px-2.5 py-1 text-xs font-medium text-maroon">Cash shift</span>
      <h1 className="mt-4 text-2xl font-semibold tracking-tight">Open your shift to start billing</h1>
      <p className="mt-1.5 text-[15px] text-muted">Count the cash in the drawer. At the end of the shift the app tells you how much should be there.</p>
      <form className="mt-6 space-y-4" onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await openShift(Number(cash || 0));
          if (r.ok) router.refresh(); else setError(r.error);
        });
      }}>
        <Field label="Opening cash in drawer">
          <input className={`${input} num`} inputMode="decimal" value={cash} onChange={(e) => setCash(e.target.value.replace(/[^\d.]/g, ""))} autoFocus />
        </Field>
        {error && <Notice tone="error">{error}</Notice>}
        <button className={`${btn.primary} h-12 w-full`} disabled={pending}>{pending ? "Opening…" : "Open shift"}</button>
      </form>
    </Card>
  );
}

export function CloseShiftForm({ expected }: { expected: number }) {
  const router = useRouter();
  const [counted, setCounted] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ expected: number; counted: number; difference: number } | null>(null);
  const [pending, start] = useTransition();
  const diff = counted === "" ? null : Number(counted) - expected;

  if (result) {
    const d = result.difference;
    return (
      <div className="space-y-3">
        <Notice tone={Math.abs(d) < 1 ? "ok" : "error"}>
          Shift closed. Expected {money(result.expected)}, counted {money(result.counted)}.{" "}
          {Math.abs(d) < 1 ? "Cash matches." : d > 0 ? `${money(d)} extra in the drawer.` : `${money(-d)} short.`}
        </Notice>
        <button className={btn.ghost} onClick={() => router.refresh()}>Done</button>
      </div>
    );
  }
  return (
    <form className="space-y-4" onSubmit={(e) => {
      e.preventDefault();
      start(async () => {
        const r = await closeShift(Number(counted), note);
        if (r.ok) setResult(r.data); else setError(r.error);
      });
    }}>
      <Field label="Cash counted in drawer" hint={diff == null ? undefined : Math.abs(diff) < 1 ? "Matches the expected cash." : diff > 0 ? `${money(diff)} more than expected` : `${money(-diff)} less than expected`}>
        <input className={`${input} num`} inputMode="decimal" value={counted} onChange={(e) => setCounted(e.target.value.replace(/[^\d.]/g, ""))} required />
      </Field>
      <Field label="Note (optional)"><input className={input} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Rs 500 given to owner" /></Field>
      {error && <Notice tone="error">{error}</Notice>}
      <button className={`${btn.primary} w-full`} disabled={pending || counted === ""}>{pending ? "Closing…" : "Close shift"}</button>
    </form>
  );
}
