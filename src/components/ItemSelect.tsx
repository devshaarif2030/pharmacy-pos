"use client";
import { itemLabel } from "@/lib/format";
import { input } from "./ui";

export type ItemOption = { id: string; name: string; strength: string | null; form: string; category: string; on_hand: number; unit: string };

export function ItemSelect({ items, value, onChange }: { items: ItemOption[]; value: string; onChange: (id: string) => void }) {
  const cats = [...new Set(items.map((i) => i.category))].sort();
  return (
    <select name="item_id" required value={value} onChange={(e) => onChange(e.target.value)} className={input}>
      <option value="">Choose an item…</option>
      {cats.map((c) => (
        <optgroup key={c} label={c}>
          {items.filter((i) => i.category === c).map((i) => (
            <option key={i.id} value={i.id}>{itemLabel(i)} ({i.on_hand} {i.unit}s)</option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}
