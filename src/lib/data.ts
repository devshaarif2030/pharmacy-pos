import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "./supabase/server";
import type { Batch, Item, ItemStock, Movement, Profile, Supplier } from "./types";

export const getMe = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const uid = data?.claims?.sub;
  if (!uid) redirect("/login");
  const { data: profile } = await supabase.from("profiles").select("id, full_name, role").eq("id", uid).single();
  return { supabase, profile: (profile ?? { id: uid, full_name: "", role: "staff" }) as Profile };
});

export type ItemRow = Item & ItemStock & { supplier: Supplier | null };

export const getItems = cache(async (): Promise<ItemRow[]> => {
  const { supabase } = await getMe();
  const [items, stock, suppliers] = await Promise.all([
    supabase.from("items").select("*").eq("active", true).order("name").order("strength"),
    supabase.from("item_stock").select("*"),
    supabase.from("suppliers").select("*"),
  ]);
  const s = new Map((stock.data as ItemStock[] | null)?.map((r) => [r.item_id, r]));
  const sup = new Map((suppliers.data as Supplier[] | null)?.map((r) => [r.id, r]));
  return ((items.data as Item[] | null) ?? []).map((i) => {
    const st = s.get(i.id);
    return {
      ...i,
      item_id: i.id,
      on_hand: st?.on_hand ?? 0,
      expired_qty: st?.expired_qty ?? 0,
      stock_value: Number(st?.stock_value ?? 0),
      next_expiry: st?.next_expiry ?? null,
      used_30d: st?.used_30d ?? 0,
      supplier: i.preferred_supplier_id ? sup.get(i.preferred_supplier_id) ?? null : null,
    };
  });
});

export const getSuppliers = cache(async (): Promise<Supplier[]> => {
  const { supabase } = await getMe();
  const { data } = await supabase.from("suppliers").select("*").order("name");
  return (data as Supplier[] | null) ?? [];
});

export async function getActiveBatches(): Promise<Batch[]> {
  const { supabase } = await getMe();
  const { data } = await supabase.from("batches").select("*").gt("qty_remaining", 0).order("expiry_date");
  return ((data as Batch[] | null) ?? []).map((b) => ({ ...b, unit_cost: Number(b.unit_cost) }));
}

export async function getMovements(opts: { itemId?: string; type?: string; limit?: number; offset?: number } = {}) {
  const { supabase } = await getMe();
  let q = supabase.from("movements").select("*", { count: "exact" }).order("created_at", { ascending: false }).order("id", { ascending: false });
  if (opts.itemId) q = q.eq("item_id", opts.itemId);
  if (opts.type) q = q.eq("type", opts.type);
  const limit = opts.limit ?? 50;
  const offset = opts.offset ?? 0;
  const { data, count } = await q.range(offset, offset + limit - 1);
  return { rows: (data as Movement[] | null) ?? [], count: count ?? 0 };
}

export const getProfilesMap = cache(async () => {
  const { supabase } = await getMe();
  const { data } = await supabase.from("profiles").select("id, full_name, role");
  return new Map(((data as Profile[] | null) ?? []).map((p) => [p.id, p]));
});

export async function getBatchesByIds(ids: string[]) {
  if (ids.length === 0) return new Map<string, Batch>();
  const { supabase } = await getMe();
  const { data } = await supabase.from("batches").select("*").in("id", ids);
  return new Map(((data as Batch[] | null) ?? []).map((b) => [b.id, b]));
}

/** Units dispensed per day for the last `days` days (UTC), oldest first. */
export async function getDailyDispensed(days = 30) {
  const { supabase } = await getMe();
  const since = new Date(Date.now() - (days + 1) * 86_400_000); // full days only, today excluded
  since.setUTCHours(0, 0, 0, 0);
  const { data } = await supabase
    .from("movements").select("qty, created_at").eq("reason", "dispensed")
    .gte("created_at", since.toISOString()).limit(5000);
  const byDay = new Map<string, number>();
  for (const r of (data as { qty: number; created_at: string }[] | null) ?? []) {
    const d = r.created_at.slice(0, 10);
    byDay.set(d, (byDay.get(d) ?? 0) - r.qty);
  }
  return Array.from({ length: days }, (_, i) => {
    const d = new Date(since.getTime() + i * 86_400_000).toISOString().slice(0, 10);
    return { day: d, units: byDay.get(d) ?? 0 };
  });
}

export async function getReceivedSince(days = 7) {
  const { supabase } = await getMe();
  const { count } = await supabase.from("movements").select("id", { count: "exact", head: true })
    .eq("type", "in").gte("created_at", new Date(Date.now() - days * 86_400_000).toISOString());
  return count ?? 0;
}
