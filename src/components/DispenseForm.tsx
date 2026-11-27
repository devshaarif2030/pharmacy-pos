"use client";
import { useMemo, useState } from "react";
import { dispenseStock } from "@/app/(app)/actions";
import { date } from "@/lib/format";
import { daysUntil, planFefo } from "@/lib/stock/engine";
import type { Batch } from "@/lib/types";
import { ActionForm } from "./ActionForm";
import { ItemSelect, type ItemOption } from "./ItemSelect";
import { ExpiryChip } from "./Status";
import { btn, Field, input } from "./ui";

export function DispenseForm({ items, batches, initialItem, today }: { items: ItemOption[]; batches: Batch[]; initialItem: string; today: string }) {
  const [itemId, setItemId] = useState(initialItem);
  const [qty, setQty] = useState("");
  const [override, setOverride] = useState("");
  const item = items.find((i) => i.id === itemId);
  const mine = useMemo(() => batches.filter((b) => b.item_id === itemId), [batches, itemId]);
  const usable = mine.filter((b) => daysUntil(b.expiry_date, today) > 0);
  const n = Number(qty);
  const plan = Number.isInteger(n) && n > 0 ? planFefo(override ? usable.filter((b) => b.id === override) : usable, n, today) : null;

  return (
    <ActionForm action={dispenseStock} onOk={() => { setQty(""); setOverride(""); }} resetOnOk={false}>
      {(pending) => (
        <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
          <div className="space-y-4">
            <Field label="Item"><ItemSelect items={items} value={itemId} onChange={(v) => { setItemId(v); setOverride(""); }} /></Field>
            <Field label={`Quantity${item ? ` (${item.unit}s)` : ""}`}>
              <input name="qty" type="number" min={1} required value={qty} onChange={(e) => setQty(e.target.value)} className={`${input} num text-lg`} />
            </Field>
            <details className="rounded-lg border border-line bg-paper/50 px-4 py-3 text-sm" open={Boolean(override)}>
              <summary className="cursor-pointer text-muted">Pick a batch yourself (needs a reason)</summary>
              <div className="mt-3 space-y-3">
                <select name="batch_id" value={override} onChange={(e) => setOverride(e.target.value)} className={input}>
                  <option value="">Automatic (first expiry first)</option>
                  {usable.map((b) => <option key={b.id} value={b.id}>{b.batch_no} · exp {date(b.expiry_date)} · {b.qty_remaining} left</option>)}
                </select>
                <input name="note" required={Boolean(override)} placeholder={override ? "Reason, e.g. patient brought the box back" : "Note (optional)"} className={input} />
              </div>
            </details>
            <button className={`${btn.primary} w-full py-3`} disabled={pending || !plan || plan.shortBy > 0}>
              {pending ? "Saving…" : "Dispense"}
            </button>
          </div>

          <div className="rounded-xl border border-dashed border-line bg-paper/40 p-5">
            <div className="text-xs font-semibold uppercase tracking-wide text-muted">Take from</div>
            {!item ? (
              <p className="mt-3 text-sm text-muted">Choose an item to see which batch to pick.</p>
            ) : usable.length === 0 ? (
              <p className="mt-3 text-sm text-expired">No usable stock. {mine.length > 0 ? "Only expired batches left." : ""}</p>
            ) : !plan ? (
              <p className="mt-3 text-sm text-muted">{usable.reduce((s, b) => s + b.qty_remaining, 0)} {item.unit}s available in {usable.length} batch{usable.length > 1 ? "es" : ""}. Enter a quantity.</p>
            ) : (
              <>
                <ol className="mt-3 space-y-2">
                  {plan.picks.map((p, i) => (
                    <li key={p.batch_id} className="flex items-center justify-between rounded-lg bg-card px-3 py-2.5 shadow-[0_1px_0_var(--color-line)]">
                      <div className="flex items-center gap-3">
                        <span className="num grid h-6 w-6 place-items-center rounded-full bg-pine text-xs text-mint">{i + 1}</span>
                        <div>
                          <div className="num text-sm font-medium">{p.batch_no}</div>
                          <div className="mt-0.5 flex items-center gap-2 text-xs text-muted"><ExpiryChip expiry={p.expiry_date} today={today} /> {date(p.expiry_date)}</div>
                        </div>
                      </div>
                      <div className="num text-lg font-semibold">{p.qty}</div>
                    </li>
                  ))}
                </ol>
                {plan.shortBy > 0 && <p className="mt-3 text-sm text-expired">Short by {plan.shortBy}. Only {plan.available} usable in stock.</p>}
                {mine.length > usable.length && <p className="mt-3 text-xs text-muted">Expired batches are never dispensed.</p>}
              </>
            )}
          </div>
        </div>
      )}
    </ActionForm>
  );
}
