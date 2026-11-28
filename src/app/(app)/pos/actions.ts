"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getMe } from "@/lib/data";

const clean = (msg: string) => msg.replace(/^.*?ERROR:\s*/i, "");
export type PosResult<T = unknown> = { ok: true; data: T } | { ok: false; error: string };
const fail = (e: string): PosResult<never> => ({ ok: false, error: clean(e) });

const money = z.coerce.number().min(0).max(10_000_000);
const opt = (max = 120) => z.preprocess((v) => (typeof v === "string" && v.trim() ? v.trim() : undefined), z.string().max(max).optional());

export async function openShift(openingCash: number): Promise<PosResult<string>> {
  const p = money.safeParse(openingCash);
  if (!p.success) return fail("Enter the opening cash");
  const { supabase } = await getMe();
  const { data, error } = await supabase.rpc("open_shift", { p_opening_cash: p.data });
  if (error) return fail(error.message);
  revalidatePath("/", "layout");
  return { ok: true, data: data as string };
}

export async function closeShift(counted: number, note: string): Promise<PosResult<{ expected: number; counted: number; difference: number }>> {
  const p = money.safeParse(counted);
  if (!p.success) return fail("Enter the cash you counted");
  const { supabase } = await getMe();
  const { data, error } = await supabase.rpc("close_shift", { p_counted_cash: p.data, p_note: note.trim() || null });
  if (error) return fail(error.message);
  revalidatePath("/", "layout");
  const d = data as { expected: number; counted: number; difference: number };
  return { ok: true, data: { expected: Number(d.expected), counted: Number(d.counted), difference: Number(d.difference) } };
}

const saleSchema = z.object({
  lines: z.array(z.object({
    item_id: z.uuid(),
    qty: z.number().int().positive().max(100_000),
    discount_pct: z.number().min(0).max(100),
    unit_price: z.number().min(0).max(1_000_000).optional(),
  })).min(1, "Cart is empty").max(200),
  customer_id: z.uuid().optional(),
  bill_discount: money,
  paid_card: money,
  paid_credit: money,
  cash_received: money.optional(),
  doctor: opt(),
  patient: opt(),
  note: opt(300),
});
export type SaleInput = z.input<typeof saleSchema>;

export async function createSale(input: SaleInput): Promise<PosResult<{ id: string; bill_no: number; total: number; cash: number; change: number }>> {
  const p = saleSchema.safeParse(input);
  if (!p.success) return fail(p.error.issues[0].message);
  const d = p.data;
  const { supabase } = await getMe();
  const { data, error } = await supabase.rpc("create_sale", {
    p_lines: d.lines, p_customer_id: d.customer_id ?? null, p_bill_discount: d.bill_discount,
    p_paid_card: d.paid_card, p_paid_credit: d.paid_credit, p_cash_received: d.cash_received ?? null,
    p_doctor: d.doctor ?? null, p_patient: d.patient ?? null, p_note: d.note ?? null,
  });
  if (error) return fail(error.message);
  revalidatePath("/", "layout");
  const r = data as { id: string; bill_no: number; total: number; cash: number; change: number };
  return { ok: true, data: { id: r.id, bill_no: Number(r.bill_no), total: Number(r.total), cash: Number(r.cash), change: Number(r.change) } };
}

const customerSchema = z.object({
  name: z.string().trim().min(2, "Enter the customer name").max(80),
  phone: opt(30),
});

export async function addCustomer(name: string, phone: string): Promise<PosResult<{ id: string; name: string }>> {
  const p = customerSchema.safeParse({ name, phone });
  if (!p.success) return fail(p.error.issues[0].message);
  const { supabase } = await getMe();
  const { data, error } = await supabase.from("customers").insert({ name: p.data.name, phone: p.data.phone ?? null }).select("id, name").single();
  if (error) return fail(error.message);
  revalidatePath("/pos");
  return { ok: true, data: data as { id: string; name: string } };
}

const returnSchema = z.object({
  sale_id: z.uuid(),
  lines: z.array(z.object({ sale_line_id: z.number().int().positive(), qty: z.number().int().min(0).max(100_000) })),
  refund: z.enum(["cash", "card", "credit"]),
  note: opt(300),
});

export async function returnSale(input: z.input<typeof returnSchema>): Promise<PosResult<{ return_no: number; total: number }>> {
  const p = returnSchema.safeParse(input);
  if (!p.success) return fail(p.error.issues[0].message);
  const lines = p.data.lines.filter((l) => l.qty > 0);
  if (lines.length === 0) return fail("Enter how many are coming back");
  const { supabase } = await getMe();
  const { data, error } = await supabase.rpc("return_sale", { p_sale_id: p.data.sale_id, p_lines: lines, p_refund: p.data.refund, p_note: p.data.note ?? null });
  if (error) return fail(error.message);
  revalidatePath("/", "layout");
  const r = data as { return_no: number; total: number };
  return { ok: true, data: { return_no: Number(r.return_no), total: Number(r.total) } };
}
