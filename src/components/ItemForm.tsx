"use client";
import { saveItem } from "@/app/(app)/actions";
import { FORMS, type Item, type Supplier } from "@/lib/types";
import { ActionForm } from "./ActionForm";
import { btn, Field, input } from "./ui";

export function ItemForm({ item, suppliers, categories }: { item?: Item; suppliers: Supplier[]; categories: string[] }) {
  return (
    <ActionForm action={saveItem} resetOnOk={!item}>
      {(pending) => (
        <div className="grid gap-4 sm:grid-cols-2">
          {item && <input type="hidden" name="id" value={item.id} />}
          <Field label="Name"><input name="name" required defaultValue={item?.name} className={input} placeholder="Paracetamol" /></Field>
          <Field label="Generic name"><input name="generic_name" defaultValue={item?.generic_name ?? ""} className={input} /></Field>
          <Field label="Form">
            <select name="form" defaultValue={item?.form ?? "tablet"} className={`${input} capitalize`}>
              {FORMS.map((f) => <option key={f}>{f}</option>)}
            </select>
          </Field>
          <Field label="Strength"><input name="strength" defaultValue={item?.strength ?? ""} className={input} placeholder="500 mg" /></Field>
          <Field label="Unit" hint="What you count: tablet, bottle, vial, piece"><input name="unit" required defaultValue={item?.unit ?? "tablet"} className={input} /></Field>
          <Field label="Category">
            <input name="category" list="cats" required defaultValue={item?.category ?? ""} className={input} />
            <datalist id="cats">{categories.map((c) => <option key={c} value={c} />)}</datalist>
          </Field>
          <Field label="Reorder point" hint="Reorder when on hand falls to this"><input name="reorder_point" type="number" min={0} required defaultValue={item?.reorder_point ?? 0} className={`${input} num`} /></Field>
          <Field label="Standard order qty" hint="Minimum suggested order"><input name="reorder_qty" type="number" min={0} required defaultValue={item?.reorder_qty ?? 0} className={`${input} num`} /></Field>
          <Field label="Preferred supplier">
            <select name="preferred_supplier_id" defaultValue={item?.preferred_supplier_id ?? ""} className={input}>
              <option value="">None</option>
              {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </Field>
          <div className="flex items-end"><button className={btn.primary} disabled={pending}>{pending ? "Saving…" : item ? "Save changes" : "Add item"}</button></div>
        </div>
      )}
    </ActionForm>
  );
}
