"use client";
import { useState } from "react";
import { receiveStock } from "@/app/(app)/actions";
import type { Supplier } from "@/lib/types";
import { ActionForm } from "./ActionForm";
import { ItemSelect, type ItemOption } from "./ItemSelect";
import { btn, Field, input } from "./ui";

type Opt = ItemOption & { preferred_supplier_id: string | null };

export function ReceiveForm({ items, suppliers, initialItem, today }: { items: Opt[]; suppliers: Supplier[]; initialItem: string; today: string }) {
  const [itemId, setItemId] = useState(initialItem);
  const item = items.find((i) => i.id === itemId);
  const min = new Date(Date.parse(today) + 86_400_000).toISOString().slice(0, 10);
  return (
    <ActionForm action={receiveStock}>
      {(pending) => (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2"><Field label="Item"><ItemSelect items={items} value={itemId} onChange={setItemId} /></Field></div>
          <Field label="Batch / lot number"><input name="batch_no" required className={`${input} num uppercase`} placeholder="e.g. PAR-2611-204" /></Field>
          <Field label="Expiry date" hint="Already-expired batches are refused"><input name="expiry" type="date" required min={min} className={`${input} num`} /></Field>
          <Field label={`Quantity${item ? ` (${item.unit}s)` : ""}`}><input name="qty" type="number" min={1} required className={`${input} num`} /></Field>
          <Field label="Unit cost"><input name="unit_cost" type="number" min={0} step="0.01" defaultValue={0} className={`${input} num`} /></Field>
          <Field label="Supplier">
            <select name="supplier_id" key={itemId} defaultValue={item?.preferred_supplier_id ?? ""} className={input}>
              <option value="">Not set</option>
              {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </Field>
          <Field label="Note"><input name="note" className={input} placeholder="Invoice no. (optional)" /></Field>
          <div className="sm:col-span-2"><button className={btn.primary} disabled={pending}>{pending ? "Saving…" : "Receive into stock"}</button></div>
        </div>
      )}
    </ActionForm>
  );
}
