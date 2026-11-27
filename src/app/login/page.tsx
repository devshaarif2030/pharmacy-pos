import type { Metadata } from "next";
import { IconCross } from "@/components/icons";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Sign in" };

const rows = [
  ["PAR-2608-417", "Paracetamol 500 mg", "Expired", "text-[#ff9b8f]"],
  ["CIP-2609-233", "Ciprofloxacin 500 mg", "12 days", "text-[#ffb27a]"],
  ["AML-2609-581", "Amlodipine 5 mg", "18 days", "text-[#ffb27a]"],
  ["AMO-2609-102", "Amoxicillin 500 mg", "45 days", "text-[#f1d27a]"],
  ["PRE-2610-664", "Prednisolone 5 mg", "85 days", "text-[#c9dd8d]"],
  ["MET-2610-318", "Metformin 500 mg", "130 days", "text-mint"],
];

export default function LoginPage() {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      <div className="ledger relative hidden flex-col justify-between overflow-hidden bg-pine p-12 text-white lg:flex">
        <div className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-mint text-pine"><IconCross className="h-4 w-4" /></span>
          <span className="font-semibold">Clinic Stock Manager</span>
        </div>

        <div className="max-w-md">
          <h1 className="text-4xl font-semibold leading-tight tracking-tight">
            Know what expires <span className="text-mint">before</span> it does.
          </h1>
          <p className="mt-4 text-white/65">
            Stock by batch, first-expiry-first-out dispensing, and a reorder list that writes itself. Built for small clinics and pharmacies.
          </p>

          <div className="mt-10 rounded-xl border border-white/10 bg-white/[0.03] font-mono text-[13px]">
            <div className="flex justify-between border-b border-white/10 px-4 py-2 text-[11px] uppercase tracking-wider text-white/40">
              <span>Batch</span><span>Expires in</span>
            </div>
            {rows.map(([b, n, e, c], i) => (
              <div key={b} className="rise flex items-center justify-between px-4 py-2" style={{ "--d": `${120 + i * 70}ms` } as React.CSSProperties}>
                <span><span className="text-white/45">{b}</span> <span className="ml-2 font-sans text-white/85">{n}</span></span>
                <span className={c}>{e}</span>
              </div>
            ))}
          </div>
        </div>

        <p className="text-xs text-white/40">Demo data only. Fictional clinic, items and suppliers.</p>
      </div>

      <div className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-md">
          <h2 className="text-2xl font-semibold tracking-tight">Sign in</h2>
          <p className="mt-1 mb-8 text-sm text-muted">Try it with a demo account. No sign-up needed.</p>
          <LoginForm />
          <p className="mt-10 text-xs text-muted">
            Built by{" "}
            <a href="https://devshaarif.com" className="font-medium text-ink underline-offset-2 hover:underline">DevShaarif</a>
            {" "}· <a href="https://github.com/devshaarif2030/clinic-stock-manager" className="underline-offset-2 hover:underline">Source on GitHub</a>
          </p>
        </div>
      </div>
    </div>
  );
}
