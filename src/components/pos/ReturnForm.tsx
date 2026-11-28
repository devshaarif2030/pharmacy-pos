"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { returnSale } from "@/app/(app)/pos/actions";
import { btn, input, Notice } from "@/components/ui";
import { money } from "@/lib/format";

type L = { id: number; label: string; unit: string; left: number };

export function ReturnForm({ saleId, lines, hasCustomer }: { saleId: string; lines: L[]; hasCustomer: boolean }) {
  const router = useRouter();
  const [qty, setQty] = useState<Record<number, string>>({});
  const [refund, setRefund] = useState<"cash" | "card" | "credit">("cash");
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  if (lines.length === 0) return <p className="text-sm text-muted">Everything on this bill has been returned.</p>;

  return (
    <form className="space-y-4" onSubmit={(e) => {
      e.preventDefault();
      start(async () => {
        const r = await returnSale({ sale_id: saleId, refund, note, lines: lines.map((l) => ({ sale_line_id: l.id, qty: Number(qty[l.id] || 0) })) });
        if (r.ok) { setMsg({ ok: true, text: `Return #${r.data.return_no} saved. Refund ${money(r.data.total)}.` }); setQty({}); router.refresh(); }
        else setMsg({ ok: false, text: r.error });
      });
    }}>
      <ul className="space-y-2">
        {lines.map((l) => (
          <li key={l.id} className="flex items-center gap-3">
            <div className="min-w-0 flex-1 text-sm"><div className="truncate font-medium">{l.label}</div><div className="text-xs text-muted">{l.left} {l.unit} can come back</div></div>
            <input className="num h-10 w-20 rounded-lg border border-line px-2 text-center" inputMode="numeric" placeholder="0"
              value={qty[l.id] ?? ""} onChange={(e) => setQty({ ...qty, [l.id]: String(Math.min(l.left, Number(e.target.value.replace(/\D/g, "")) || 0) || "") })} />
          </li>
        ))}
      </ul>
      <div className="grid grid-cols-3 gap-1 rounded-full border border-line p-1">
        {(["cash", "card", "credit"] as const).map((m) => (
          <button type="button" key={m} disabled={m === "credit" && !hasCustomer} onClick={() => setRefund(m)}
            className={`rounded-full py-2 text-sm capitalize disabled:opacity-30 ${refund === m ? "bg-ink font-medium text-white" : "text-muted"}`}>{m === "credit" ? "Udhaar" : m}</button>
        ))}
      </div>
      <input className={input} placeholder="Reason (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
      {msg && <Notice tone={msg.ok ? "ok" : "error"}>{msg.text}</Notice>}
      <button className={`${btn.primary} w-full`} disabled={pending || !Object.values(qty).some((v) => Number(v) > 0)}>{pending ? "Saving…" : "Save return"}</button>
    </form>
  );
}
