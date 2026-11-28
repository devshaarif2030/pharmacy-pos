import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "./supabase/server";
import type { Batch, Customer, Item, ItemStock, Movement, Profile, Sale, SaleLine, Shift, Supplier } from "./types";

export const getMe = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const uid = data?.claims?.sub;
  if (!uid) redirect("/login");
  const { data: profile } = await supabase.from("profiles").select("id, full_name, role").eq("id", uid).single();
  return { supabase, profile: (profile ?? { id: uid, full_name: "", role: "cashier" }) as Profile };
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
      retail_price: Number(i.retail_price ?? 0),
      tax_rate: Number(i.tax_rate ?? 0),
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
  const since = new Date(Date.now() - days * 86_400_000); // last full days, today excluded
  since.setUTCHours(0, 0, 0, 0);
  const { data } = await supabase
    .from("movements").select("qty, created_at").in("reason", ["dispensed", "sold"])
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

export async function getOpenShift() {
  const { supabase, profile } = await getMe();
  const { data } = await supabase.from("shifts").select("*").eq("user_id", profile.id).is("closed_at", null).maybeSingle();
  return (data as Shift | null) ?? null;
}

export const getCustomers = cache(async () => {
  const { supabase } = await getMe();
  const [c, b] = await Promise.all([
    supabase.from("customers").select("id, name, phone, credit_limit").order("name"),
    supabase.from("customer_balances").select("customer_id, balance"),
  ]);
  const bal = new Map(((b.data as { customer_id: string; balance: number }[] | null) ?? []).map((r) => [r.customer_id, Number(r.balance)]));
  return ((c.data as Customer[] | null) ?? []).map((x) => ({ ...x, credit_limit: Number(x.credit_limit), balance: bal.get(x.id) ?? 0 }));
});

const toNum = <T extends Record<string, unknown>>(r: T, keys: (keyof T)[]) => {
  const o = { ...r };
  for (const k of keys) if (o[k] != null) (o[k] as unknown) = Number(o[k]);
  return o;
};
const SALE_NUM: (keyof Sale)[] = ["subtotal", "bill_discount", "tax", "total", "paid_cash", "paid_card", "paid_credit", "cash_received"];

/** Bills for one day (UTC date string) or the latest bills. */
export async function getSales(opts: { day?: string; q?: string; limit?: number } = {}) {
  const { supabase } = await getMe();
  let q = supabase.from("sales").select("*").order("created_at", { ascending: false }).limit(opts.limit ?? 200);
  if (opts.day) {
    const start = new Date(opts.day + "T00:00:00Z");
    q = q.gte("created_at", start.toISOString()).lt("created_at", new Date(start.getTime() + 86_400_000).toISOString());
  }
  if (opts.q && /^\d+$/.test(opts.q)) q = q.eq("bill_no", Number(opts.q));
  const { data } = await q;
  return ((data as Sale[] | null) ?? []).map((s) => toNum(s, SALE_NUM));
}

export type ReturnRow = { id: string; return_no: number; sale_id: string; created_at: string; user_id: string; shift_id: string | null; total: number; refund_method: "cash" | "card" | "credit"; note: string | null };

export async function getReturnsForDay(day: string) {
  const { supabase } = await getMe();
  const start = new Date(day + "T00:00:00Z");
  const { data } = await supabase.from("sale_returns").select("*")
    .gte("created_at", start.toISOString()).lt("created_at", new Date(start.getTime() + 86_400_000).toISOString());
  return ((data as ReturnRow[] | null) ?? []).map((r) => ({ ...r, total: Number(r.total) }));
}

export async function getSale(id: string) {
  const { supabase } = await getMe();
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [s, lines, rets] = await Promise.all([
    supabase.from("sales").select("*").eq("id", id).maybeSingle(),
    supabase.from("sale_lines").select("*").eq("sale_id", id).order("id"),
    supabase.from("sale_returns").select("*, sale_return_lines(*)").eq("sale_id", id).order("created_at"),
  ]);
  if (!s.data) return null;
  type RetLine = { id: number; sale_line_id: number; qty: number; amount: number };
  return {
    sale: toNum(s.data as Sale, SALE_NUM),
    lines: ((lines.data as SaleLine[] | null) ?? []).map((l) => toNum(l, ["unit_price", "discount_pct", "line_total", "unit_cost"])),
    returns: ((rets.data as (ReturnRow & { sale_return_lines: RetLine[] })[] | null) ?? []).map((r) => ({
      ...r, total: Number(r.total), sale_return_lines: r.sale_return_lines.map((x) => ({ ...x, amount: Number(x.amount) })),
    })),
  };
}

export async function getShifts(limit = 20) {
  const { supabase } = await getMe();
  const { data } = await supabase.from("shifts").select("*").order("opened_at", { ascending: false }).limit(limit);
  return ((data as Shift[] | null) ?? []).map((s) => toNum(s, ["opening_cash", "expected_cash", "counted_cash"]));
}

export async function getShiftExpected(id: string) {
  const { supabase } = await getMe();
  const { data } = await supabase.rpc("shift_expected_cash", { p_shift_id: id });
  return Number(data ?? 0);
}
