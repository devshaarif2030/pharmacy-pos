"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getMe } from "@/lib/data";
import { FORMS } from "@/lib/types";

export type ActionState = { ok?: string; error?: string; at?: number };

const clean = (msg: string) => msg.replace(/^.*?ERROR:\s*/i, "");
const done = (ok: string): ActionState => {
  revalidatePath("/", "layout");
  return { ok, at: Date.now() };
};
const fail = (error: string): ActionState => ({ error: clean(error), at: Date.now() });
const optUuid = z.preprocess((v) => (v === "" || v == null ? undefined : v), z.uuid().optional());
const optText = z.preprocess((v) => (typeof v === "string" && v.trim() ? v.trim() : undefined), z.string().max(300).optional());

const receiveSchema = z.object({
  item_id: z.uuid({ error: "Pick an item" }),
  batch_no: z.string().trim().min(1, "Batch number is required").max(40),
  expiry: z.iso.date({ error: "Enter the expiry date" }),
  qty: z.coerce.number().int().positive("Quantity must be more than 0").max(1_000_000),
  unit_cost: z.coerce.number().min(0).max(100_000).default(0),
  supplier_id: optUuid,
  note: optText,
});

export async function receiveStock(_: ActionState, form: FormData): Promise<ActionState> {
  const p = receiveSchema.safeParse(Object.fromEntries(form));
  if (!p.success) return fail(p.error.issues[0].message);
  const { supabase } = await getMe();
  const { error } = await supabase.rpc("receive_stock", {
    p_item_id: p.data.item_id, p_batch_no: p.data.batch_no, p_expiry: p.data.expiry, p_qty: p.data.qty,
    p_unit_cost: p.data.unit_cost, p_supplier_id: p.data.supplier_id ?? null, p_note: p.data.note ?? null,
  });
  if (error) return fail(error.message);
  return done(`Received ${p.data.qty} into batch ${p.data.batch_no}.`);
}

const dispenseSchema = z.object({
  item_id: z.uuid({ error: "Pick an item" }),
  qty: z.coerce.number().int().positive("Quantity must be more than 0").max(100_000),
  batch_id: optUuid,
  note: optText,
});

export async function dispenseStock(_: ActionState, form: FormData): Promise<ActionState> {
  const p = dispenseSchema.safeParse(Object.fromEntries(form));
  if (!p.success) return fail(p.error.issues[0].message);
  const { supabase } = await getMe();
  const { error } = await supabase.rpc("dispense_stock", {
    p_item_id: p.data.item_id, p_qty: p.data.qty, p_batch_id: p.data.batch_id ?? null, p_note: p.data.note ?? null,
  });
  if (error) return fail(error.message);
  return done(`Dispensed ${p.data.qty}.`);
}

const adjustSchema = z.object({
  batch_id: z.uuid(),
  reason: z.enum(["damaged", "expired", "count", "returned", "other"]),
  qty: z.preprocess((v) => (v === "" ? undefined : v), z.coerce.number().int().min(0, "Quantity cannot be negative").optional()),
  note: optText,
});

export async function adjustStock(_: ActionState, form: FormData): Promise<ActionState> {
  const p = adjustSchema.safeParse(Object.fromEntries(form));
  if (!p.success) return fail(p.error.issues[0].message);
  const { supabase } = await getMe();
  const isCount = p.data.reason === "count";
  const { data, error } = await supabase.rpc("adjust_stock", {
    p_batch_id: p.data.batch_id, p_reason: p.data.reason,
    p_qty: isCount ? null : p.data.qty ?? null,
    p_counted: isCount ? p.data.qty ?? null : null,
    p_note: p.data.note ?? null,
  });
  if (error) return fail(error.message);
  return done(data ? "Adjustment saved." : "Count matches. Nothing to change.");
}

const itemSchema = z.object({
  id: optUuid,
  name: z.string().trim().min(2, "Name is required").max(80),
  generic_name: optText,
  form: z.enum(FORMS),
  strength: optText,
  unit: z.string().trim().min(1).max(20),
  category: z.string().trim().min(1).max(40),
  reorder_point: z.coerce.number().int().min(0).max(1_000_000),
  reorder_qty: z.coerce.number().int().min(0).max(1_000_000),
  preferred_supplier_id: optUuid,
});

export async function saveItem(_: ActionState, form: FormData): Promise<ActionState> {
  const p = itemSchema.safeParse(Object.fromEntries(form));
  if (!p.success) return fail(p.error.issues[0].message);
  const { supabase, profile } = await getMe();
  if (profile.role !== "admin") return fail("Only an admin can change items.");
  const { id, ...row } = p.data;
  const values = { ...row, generic_name: row.generic_name ?? null, strength: row.strength ?? null, preferred_supplier_id: row.preferred_supplier_id ?? null };
  const { error } = id
    ? await supabase.from("items").update(values).eq("id", id)
    : await supabase.from("items").insert(values);
  if (error) return fail(error.code === "23505" ? "This item already exists." : error.message);
  return done(id ? "Item updated." : `Added ${row.name}.`);
}
