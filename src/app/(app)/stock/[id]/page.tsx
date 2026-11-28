import { can } from "@/lib/types";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdjustBatch } from "@/components/AdjustBatch";
import { ItemForm } from "@/components/ItemForm";
import { MovementList } from "@/components/MovementList";
import { ExpiryChip, LowChip } from "@/components/Status";
import { ButtonLink, Card, Empty, PageHeader, td, th } from "@/components/ui";
import { getItems, getMe, getMovements, getSuppliers } from "@/lib/data";
import { date, itemLabel, money, num } from "@/lib/format";
import { daysOfCover, daysUntil, needsReorder, suggestedOrderQty, todayISO } from "@/lib/stock/engine";
import type { Batch } from "@/lib/types";

export default async function ItemPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [{ supabase, profile }, items, suppliers] = await Promise.all([getMe(), getItems(), getSuppliers()]);
  const item = items.find((i) => i.id === id);
  if (!item) notFound();
  const today = todayISO();
  const [{ data }, history] = await Promise.all([
    supabase.from("batches").select("*").eq("item_id", id).order("expiry_date"),
    getMovements({ itemId: id, limit: 25 }),
  ]);
  const batches = ((data as Batch[] | null) ?? []).map((b) => ({ ...b, unit_cost: Number(b.unit_cost) }));
  const inStock = batches.filter((b) => b.qty_remaining > 0);
  const firstUsable = inStock.find((b) => daysUntil(b.expiry_date, today) > 0);
  const cover = daysOfCover(item.on_hand, item.used_30d);
  const supName = new Map(suppliers.map((s) => [s.id, s.name]));

  const stats = [
    { label: "On hand", value: num(item.on_hand), sub: `${item.unit}s, not expired` },
    { label: "Used last 30 days", value: num(item.used_30d), sub: cover === null ? "no recent use" : `about ${cover} days of cover` },
    { label: "Reorder point", value: num(item.reorder_point), sub: needsReorder(item) ? `order ${num(suggestedOrderQty({ ...item, lead_time_days: item.supplier?.lead_time_days ?? 7 }))} now` : "stock is above it" },
    { label: "Value", value: money(item.stock_value), sub: "usable stock at cost" },
  ];

  return (
    <>
      <div className="mb-3 text-sm text-muted"><Link href="/stock" className="hover:underline">Stock</Link> / {item.category}</div>
      <PageHeader
        title={itemLabel(item)}
        sub={[item.generic_name, item.form, item.supplier?.name].filter(Boolean).join(" · ")}
        actions={<>{can.sell(profile.role) && <ButtonLink href="/pos">Sell at POS</ButtonLink>}{can.stock(profile.role) && <ButtonLink href={`/receive?item=${item.id}`} variant="primary">Receive stock</ButtonLink>}</>}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="rounded-3xl border border-line bg-card p-6">
            <div className="text-[15px] font-medium text-ink/80">{s.label}</div>
            <div className="display mt-4 text-[36px] leading-none">{s.value}</div>
            <div className="mt-4 text-sm text-muted">{s.sub}</div>
          </div>
        ))}
      </div>

      <Card className="mt-6" title="Batches" action={<div className="flex items-center gap-2">{needsReorder(item) && <LowChip />}<span className="text-xs text-muted">Dispensing order: first expiry first</span></div>}>
        {inStock.length === 0 ? (
          <Empty>No stock left. Receive a batch to start.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px]">
              <thead><tr className="border-y border-line bg-paper/50"><th className={th}>Batch</th><th className={th}>Expiry</th><th className={`${th} text-right`}>Left</th><th className={`${th} text-right`}>Unit cost</th><th className={th}>Supplier</th><th className={th}>Received</th><th className={th} /></tr></thead>
              <tbody>
                {inStock.map((b) => {
                  const expired = daysUntil(b.expiry_date, today) <= 0;
                  return (
                    <tr key={b.id} className={`border-b border-line align-top last:border-0 ${expired ? "bg-expired-soft/40" : ""}`}>
                      <td className={td}>
                        <div className="mono font-medium">{b.batch_no}</div>
                        {firstUsable?.id === b.id && <div className="mt-0.5 inline-flex rounded-full bg-maroon-soft px-2 py-0.5 text-[11px] font-medium text-maroon">Use next</div>}
                      </td>
                      <td className={td}><ExpiryChip expiry={b.expiry_date} today={today} /><div className="num mt-0.5 text-xs text-muted">{date(b.expiry_date)}</div></td>
                      <td className={`${td} num text-right font-semibold`}>{num(b.qty_remaining)}<span className="font-normal text-muted"> / {num(b.qty_received)}</span></td>
                      <td className={`${td} num text-right text-muted`}>{money(b.unit_cost)}</td>
                      <td className={`${td} text-xs text-muted`}>{(b.supplier_id && supName.get(b.supplier_id)) || "-"}</td>
                      <td className={`${td} num text-xs text-muted`}>{date(b.received_at)}</td>
                      <td className={`${td} text-right`}>{can.stock(profile.role) && <AdjustBatch batchId={b.id} batchNo={b.batch_no} remaining={b.qty_remaining} expired={expired} />}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {profile.role === "owner" && (
        <Card className="mt-6" title="Item settings (owner)">
          <div className="px-7 pb-7"><ItemForm item={item} suppliers={suppliers} categories={[...new Set(items.map((i) => i.category))]} /></div>
        </Card>
      )}

      <Card className="mt-6" title="History"><MovementList rows={history.rows} showItem={false} /></Card>
    </>
  );
}
