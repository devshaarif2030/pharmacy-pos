import { getItems, getMe } from "@/lib/data";
import { itemLabel } from "@/lib/format";
import { buildReorder, lastUnitCosts } from "@/lib/reorder";
import { todayISO } from "@/lib/stock/engine";

const cell = (v: string | number | null) => {
  const s = v === null ? "" : String(v);
  return /[",\n]/.test(s) || /^[=+\-@]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export async function GET() {
  const [{ supabase }, items] = await Promise.all([getMe(), getItems()]);
  const groups = buildReorder(items, await lastUnitCosts(supabase));
  const rows = [["Supplier", "Item", "Form", "Unit", "On hand", "Reorder point", "Used last 30 days", "Days of cover", "Order qty", "Est. unit cost", "Est. cost"]];
  for (const g of groups)
    for (const l of g.lines)
      rows.push([g.name, itemLabel(l), l.form, l.unit, String(l.on_hand), String(l.reorder_point), String(l.used_30d), l.cover === null ? "" : String(l.cover), String(l.suggested), (l.suggested ? l.est_cost / l.suggested : 0).toFixed(2), l.est_cost.toFixed(2)]);
  const body = rows.map((r) => r.map(cell).join(",")).join("\n");
  return new Response(body, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="reorder-${todayISO()}.csv"` },
  });
}
