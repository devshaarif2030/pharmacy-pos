import type { ItemRow } from "./data";
import { daysOfCover, needsReorder, suggestedOrderQty } from "./stock/engine";

export type ReorderLine = ItemRow & { suggested: number; cover: number | null; est_cost: number };

/** Lines grouped by preferred supplier. Estimated cost uses the item's latest known unit cost. */
export function buildReorder(items: ItemRow[], lastCost: Map<string, number>) {
  const lines: ReorderLine[] = items.filter(needsReorder).map((i) => {
    const suggested = suggestedOrderQty({ ...i, lead_time_days: i.supplier?.lead_time_days ?? 7 });
    return { ...i, suggested, cover: daysOfCover(i.on_hand, i.used_30d), est_cost: suggested * (lastCost.get(i.id) ?? 0) };
  });
  const groups = new Map<string, { name: string; lead: number | null; email: string | null; lines: ReorderLine[] }>();
  for (const l of lines) {
    const key = l.supplier?.id ?? "none";
    if (!groups.has(key)) groups.set(key, { name: l.supplier?.name ?? "No supplier set", lead: l.supplier?.lead_time_days ?? null, email: l.supplier?.email ?? null, lines: [] });
    groups.get(key)!.lines.push(l);
  }
  return [...groups.values()].map((g) => ({ ...g, lines: g.lines.sort((a, b) => (a.cover ?? 1e9) - (b.cover ?? 1e9)) }));
}

export async function lastUnitCosts(supabase: Awaited<ReturnType<typeof import("./supabase/server").createClient>>) {
  const { data } = await supabase.from("batches").select("item_id, unit_cost, received_at").order("received_at", { ascending: false });
  const m = new Map<string, number>();
  for (const r of (data as { item_id: string; unit_cost: number }[] | null) ?? []) if (!m.has(r.item_id)) m.set(r.item_id, Number(r.unit_cost));
  return m;
}
