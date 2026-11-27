import Link from "next/link";
import { bucketStyle, ExpiryChip } from "@/components/Status";
import { IconAlert, IconArrow, IconClock, IconReorder, IconStock } from "@/components/icons";
import { MovementList } from "@/components/MovementList";
import { Card, Empty, PageHeader, td, th } from "@/components/ui";
import { getActiveBatches, getItems, getMe, getMovements } from "@/lib/data";
import { date, itemLabel, money, num } from "@/lib/format";
import { daysUntil, expiryBucket, needsReorder, suggestedOrderQty, todayISO, type ExpiryBucket } from "@/lib/stock/engine";

export const metadata = { title: "Dashboard" };

export default async function Dashboard() {
  const [{ profile }, items, batches, recent] = await Promise.all([getMe(), getItems(), getActiveBatches(), getMovements({ limit: 8 })]);
  const today = todayISO();
  const byId = new Map(items.map((i) => [i.id, i]));

  const buckets: Record<ExpiryBucket, { qty: number; value: number; batches: number }> = {
    expired: { qty: 0, value: 0, batches: 0 }, "30": { qty: 0, value: 0, batches: 0 },
    "60": { qty: 0, value: 0, batches: 0 }, "90": { qty: 0, value: 0, batches: 0 }, ok: { qty: 0, value: 0, batches: 0 },
  };
  for (const b of batches) {
    const k = expiryBucket(b.expiry_date, today);
    buckets[k].qty += b.qty_remaining;
    buckets[k].value += b.qty_remaining * b.unit_cost;
    buckets[k].batches += 1;
  }
  const totalValue = Object.values(buckets).reduce((s, x) => s + x.value, 0);
  const usableValue = totalValue - buckets.expired.value;
  const reorder = items.filter(needsReorder).sort((a, b) => a.on_hand / Math.max(1, a.reorder_point) - b.on_hand / Math.max(1, b.reorder_point));
  const actNow = batches
    .filter((b) => ["expired", "30"].includes(expiryBucket(b.expiry_date, today)))
    .sort((a, b) => a.expiry_date.localeCompare(b.expiry_date));

  const hour = new Date().getUTCHours();
  const hello = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  const kpis = [
    { label: "Usable stock value", value: money(usableValue), sub: `${num(items.length)} items · ${num(batches.length)} batches`, Icon: IconStock, tone: "text-leaf" },
    { label: "Expired on shelf", value: money(buckets.expired.value), sub: `${buckets.expired.batches} batches to write off`, Icon: IconAlert, tone: "text-expired" },
    { label: "Expiring in 30 days", value: money(buckets["30"].value), sub: `${buckets["30"].batches} batches · use first`, Icon: IconClock, tone: "text-d30" },
    { label: "Items to reorder", value: num(reorder.length), sub: "at or below reorder point", Icon: IconReorder, tone: "text-pine" },
  ];

  const order: ExpiryBucket[] = ["expired", "30", "60", "90", "ok"];
  const later = { ...bucketStyle, ok: { ...bucketStyle.ok, label: "Later" } };

  return (
    <>
      <PageHeader title={`${hello}${profile.full_name ? `, ${profile.full_name.split(" ")[0]}` : ""}`} sub={`Stock position on ${date(today)}`} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((k, i) => (
          <div key={k.label} className="rise rounded-xl border border-line bg-card p-5" style={{ "--d": `${i * 60}ms` } as React.CSSProperties}>
            <div className="flex items-center justify-between text-xs font-medium text-muted">
              {k.label}
              <k.Icon className={`h-[18px] w-[18px] ${k.tone}`} />
            </div>
            <div className={`num mt-3 text-2xl font-semibold ${k.tone}`}>{k.value}</div>
            <div className="mt-1 text-xs text-muted">{k.sub}</div>
          </div>
        ))}
      </div>

      <Card className="mt-6 p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold">Expiry runway</h2>
          <span className="text-xs text-muted">Stock value at cost, by time left before expiry</span>
        </div>
        <div className="mt-4 flex h-3 gap-[3px] overflow-hidden rounded-full">
          {order.map((k) =>
            buckets[k].value > 0 ? (
              <div key={k} className={later[k].dot} style={{ width: `${Math.max(1.5, (buckets[k].value / totalValue) * 100)}%` }} title={`${later[k].label}: ${money(buckets[k].value)}`} />
            ) : null,
          )}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-5">
          {order.map((k) => (
            <div key={k}>
              <div className="flex items-center gap-1.5 text-xs text-muted">
                <span className={`h-2 w-2 rounded-full ${later[k].dot}`} /> {later[k].label}
              </div>
              <div className="num mt-1 text-sm font-semibold">{money(buckets[k].value)}</div>
              <div className="num text-xs text-muted">{num(buckets[k].qty)} units</div>
            </div>
          ))}
        </div>
      </Card>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Card title="Act now: expired and expiring in 30 days" action={<span className="num text-xs text-muted">{actNow.length}</span>}>
          {actNow.length === 0 ? (
            <Empty>Nothing expired or close to expiry.</Empty>
          ) : (
            <div className="max-h-[420px] overflow-auto">
              <table className="w-full">
                <thead className="sticky top-0 bg-card">
                  <tr className="border-b border-line"><th className={th}>Item / batch</th><th className={th}>Expiry</th><th className={`${th} text-right`}>Qty</th><th className={`${th} text-right`}>Value</th></tr>
                </thead>
                <tbody>
                  {actNow.map((b) => {
                    const it = byId.get(b.item_id);
                    const d = daysUntil(b.expiry_date, today);
                    return (
                      <tr key={b.id} className="border-b border-line/70 last:border-0 hover:bg-paper/60">
                        <td className={td}>
                          <Link href={`/stock/${b.item_id}`} className="font-medium hover:underline">{it ? itemLabel(it) : "Item"}</Link>
                          <div className="num text-xs text-muted">{b.batch_no}</div>
                        </td>
                        <td className={td}>
                          <ExpiryChip expiry={b.expiry_date} today={today} />
                          <div className="num mt-0.5 text-xs text-muted">{d <= 0 ? `${date(b.expiry_date)}` : `${d} days · ${date(b.expiry_date)}`}</div>
                        </td>
                        <td className={`${td} num text-right`}>{num(b.qty_remaining)}</td>
                        <td className={`${td} num text-right`}>{money(b.qty_remaining * b.unit_cost)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card title="Reorder now" action={<Link href="/reorder" className="flex items-center gap-1 text-xs font-medium text-leaf hover:underline">Full list <IconArrow className="h-3.5 w-3.5" /></Link>}>
          {reorder.length === 0 ? (
            <Empty>Every item is above its reorder point.</Empty>
          ) : (
            <ul>
              {reorder.slice(0, 7).map((i) => (
                <li key={i.id} className="flex items-center justify-between gap-3 border-b border-line/70 px-5 py-3 last:border-0">
                  <div className="min-w-0">
                    <Link href={`/stock/${i.id}`} className="block truncate text-sm font-medium hover:underline">{itemLabel(i)}</Link>
                    <div className="mt-1.5 h-1.5 w-40 overflow-hidden rounded-full bg-line">
                      <div className="h-full rounded-full bg-d30" style={{ width: `${Math.min(100, (i.on_hand / Math.max(1, i.reorder_point)) * 100)}%` }} />
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="num text-sm font-semibold">{num(i.on_hand)} <span className="text-xs font-normal text-muted">/ {num(i.reorder_point)}</span></div>
                    <div className="num text-xs text-leaf">order {num(suggestedOrderQty({ ...i, lead_time_days: i.supplier?.lead_time_days ?? 7 }))}</div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card className="mt-6" title="Recent activity" action={<Link href="/activity" className="flex items-center gap-1 text-xs font-medium text-leaf hover:underline">Activity log <IconArrow className="h-3.5 w-3.5" /></Link>}>
        <MovementList rows={recent.rows} />
      </Card>
    </>
  );
}
