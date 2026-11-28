import type { Metadata } from "next";
import { IconCross } from "@/components/icons";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <div className="glow-page relative flex min-h-dvh flex-col px-6 py-8 sm:px-10">
      <div className="flex items-center gap-3 text-white">
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-white/10 ring-1 ring-white/15"><IconCross className="h-4 w-4" /></span>
        <span className="text-[19px] font-semibold tracking-tight">Pharmacy POS</span>
      </div>

      <div className="flex flex-1 items-center justify-center py-12">
        <div className="rise w-full max-w-[520px] rounded-[28px] bg-white p-8 shadow-[0_30px_80px_-20px_rgb(0_0_0/0.6)] sm:p-11 sm:max-w-[640px]">
          <h1 className="text-[32px] font-semibold tracking-[-0.02em]">Sign in</h1>
          <p className="mt-2 text-[15px] text-muted">Billing and stock for a medical store. Pick a role to try the demo.</p>
          <div className="mt-8"><LoginForm /></div>
        </div>
      </div>

      <p className="text-center text-sm text-white/55">
        Demo data only · Built by <a href="https://devshaarif.com" className="text-white/80 hover:text-white">DevShaarif</a> · <a href="https://github.com/devshaarif2030/pharmacy-pos" className="text-white/80 hover:text-white">Source</a>
      </p>
    </div>
  );
}
