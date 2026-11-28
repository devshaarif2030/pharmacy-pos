import Link from "next/link";
import { IconAlert, IconArrow, IconClock, IconIn, IconReorder } from "@/components/icons";
import { MovementList } from "@/components/MovementList";
import { bucketStyle, ExpiryChip } from "@/components/Status";
import { UsageChart } from "@/components/UsageChart";
import { ButtonLink, Card, Empty, IconChip, PageHeader, td, th } from "@/components/ui";
import { getActiveBatches, getDailyDispensed, getItems, getMe, getMovements, getReceivedSince, getReturnsForDay, getSales } from "@/lib/data";
import { can } from "@/lib/types";
import { date, itemLabel, money, num, storeToday } from "@/lib/format";
import { daysUntil, expiryBucket, needsReorder, suggestedOrderQty, todayISO, type ExpiryBucket } from "@/lib/stock/engine";

export const metadata = { title: "Dashboard" };

export default async function Dashboard() {
  const { profile } = await getMe(); // dynamic access first, then the date
  const today = todayISO();
  const [, items, batches, recent, daily, received7, sales, returns] = await Promise.all([
    getMe(), getItems(), getActiveBatches(), getMovements({ limit: 6 }), getDailyDispensed(30), getReceivedSince(7),
    getSales({ day: storeToday() }), getReturnsForDay(storeToday()),
  ]);
  const sold = sales.reduce((s, x) => s + x.total, 0);
  const refunds = returns.reduce((s, r) => s + r.total, 0);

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
  const totalValue = Object.values(buckets).reduce((s, x) => s + x.value, 0) || 1;
  const usableValue = totalValue - buckets.expired.value;
  const reorder = items.filter(needsReorder).sort((a, b) => a.on_hand / Math.max(1, a.reorder_point) - b.on_hand / Math.max(1, b.reorder_point));
  const actNow = batches.filter((b) => ["expired", "30"].includes(expiryBucket(b.expiry_date, today))).sort((a, b) => a.expiry_date.localeCompare(b.expiry_date));
  const dispensed30 = daily.reduce((s, d) => s + d.units, 0);
  const outOfStock = items.filter((i) => i.on_hand === 0).length;

  const tiles = [
    { label: "Expired on shelf", value: money(buckets.expired.value), foot: "Batches to write off", n: buckets.expired.batches, Icon: IconAlert, tone: buckets.expired.batches ? "text-expired" : "" },
    { label: "Expiring in 30 days", value: money(buckets["30"].value), foot: "Batches to use first", n: buckets["30"].batches, Icon: IconClock, tone: buckets["30"].batches ? "text-d30" : "" },
    { label: "Items to reorder", value: num(reorder.length), foot: "Out of stock", n: outOfStock, Icon: IconReorder, tone: "" },
    { label: "Deliveries this week", value: num(received7), foot: "Batches in stock", n: batches.length, Icon: IconIn, tone: "" },
  ];
  const order: ExpiryBucket[] = ["expired", "30", "60", "90", "ok"];
  const labels: Record<ExpiryBucket, string> = { expired: "Expired", "30": "≤ 30 days", "60": "≤ 60 days", "90": "≤ 90 days", ok: "Later" };

  return (
    <>
      <PageHeader
        title="Dashboard"
        sub={`Stock, expiry and reorder position for ${date(today)}`}
        actions={<>{can.stock(profile.role) && <ButtonLink href="/reorder/csv">Export reorder</ButtonLink>}{can.sell(profile.role) ? <ButtonLink href="/pos" variant="primary">New bill</ButtonLink> : <ButtonLink href="/receive" variant="primary">Receive stock</ButtonLink>}</>}
      />

      {can.sell(profile.role) && (
        <Link href="/sales" className="mb-5 flex flex-wrap items-center gap-x-10 gap-y-3 rounded-3xl border border-line bg-card px-7 py-5 transition hover:border-ink/20">
          <div><div className="text-sm text-muted">Today&apos;s net sales</div><div className="num mt-1 text-3xl font-light tracking-tight">{money(sold - refunds)}</div></div>
          <Mini k="Bills" v={num(sales.length)} />
          <Mini k="Cash" v={money(sales.reduce((s, x) => s + x.paid_cash, 0))} />
          <Mini k="Card" v={money(sales.reduce((s, x) => s + x.paid_card, 0))} />
          <Mini k="Udhaar" v={money(sales.reduce((s, x) => s + x.paid_credit, 0))} />
          <Mini k="Returns" v={money(refunds)} />
          <span className="ml-auto inline-flex items-center gap-1 text-sm text-maroon">All sales <IconArrow className="h-4 w-4" /></span>
        </Link>
      )}

      <div className="grid gap-5 xl:grid-cols-[1.35fr_1fr]">
        {/* Hero */}
        <section className="glow rise relative overflow-hidden rounded-3xl p-8 text-white shadow-[0_20px_60px_-25px_rgb(0_0_0/0.55)]">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="text-[15px] text-white/70">Usable stock value · at cost</div>
              <div className="display mt-4 text-7xl">{money(usableValue)}</div>
              <div className="mt-3 text-[15px] text-white/60">
                {num(items.length)} items &nbsp;·&nbsp; Avg <span className="text-white">{num(Math.round(dispensed30 / 30))}</span> units sold / day
              </div>
            </div>
            <span className="rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-sm text-white/80">Last 30 days</span>
          </div>
          <div className="mt-10"><UsageChart data={daily} /></div>
        </section>

        <div className="grid gap-5 sm:grid-cols-2">
          {tiles.map((t, i) => (
            <section key={t.label} className="rise flex flex-col rounded-3xl border border-line bg-card p-6" style={{ "--d": `${80 + i * 60}ms` } as React.CSSProperties}>
              <div className="flex items-start justify-between gap-3">
                <span className="text-[15px] font-medium text-ink/80">{t.label}</span>
                <IconChip><t.Icon className="h-[18px] w-[18px]" /></IconChip>
              </div>
              <div className={`display num mt-5 whitespace-nowrap text-[30px] leading-none 2xl:text-[40px] ${t.tone}`}>{t.value}</div>
              <div className="mt-auto flex items-center justify-between pt-8 text-sm text-muted">
                <span>{t.foot}</span><span className="num font-medium text-ink">{num(t.n)}</span>
              </div>
            </section>
          ))}
        </div>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.35fr_1fr]">
        <Card title="Expiry runway" sub="Stock value at cost, by time left before expiry">
          <div className="px-7 pb-7">
            <div className="flex h-4 gap-1 overflow-hidden rounded-full">
              {order.map((k) => buckets[k].value > 0 && (
                <div key={k} className={`${bucketStyle[k].dot} rounded-full`} style={{ width: `${Math.max(2, (buckets[k].value / totalValue) * 100)}%` }} />
              ))}
            </div>
            <div className="mt-6 grid grid-cols-2 gap-5 sm:grid-cols-5">
              {order.map((k) => (
                <div key={k}>
                  <div className="flex items-center gap-2 text-sm text-muted"><span className={`h-2 w-2 rounded-full ${bucketStyle[k].dot}`} />{labels[k]}</div>
                  <div className="num mt-1.5 text-xl font-medium tracking-tight">{money(buckets[k].value)}</div>
                  <div className="num text-sm text-muted">{num(buckets[k].qty)} units</div>
                </div>
              ))}
            </div>
          </div>
        </Card>

        <Card title="Reorder now" sub="At or below reorder point" action={<Link href="/reorder" className="flex items-center gap-1 text-sm font-medium hover:underline">View all <IconArrow className="h-4 w-4" /></Link>}>
          {reorder.length === 0 ? <Empty>Every item is above its reorder point.</Empty> : (
            <ul className="px-3 pb-3">
              {reorder.slice(0, 5).map((i) => (
                <li key={i.id}>
                  <Link href={`/stock/${i.id}`} className="flex items-center justify-between gap-4 rounded-2xl px-4 py-3 hover:bg-paper">
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[15px] font-medium">{itemLabel(i)}</div>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-paper">
                        <div className={`h-full rounded-full ${i.on_hand === 0 ? "bg-expired" : "bg-ink"}`} style={{ width: `${Math.min(100, (i.on_hand / Math.max(1, i.reorder_point)) * 100)}%` }} />
                      </div>
                    </div>
                    <div className="w-28 text-right">
                      <div className="num text-[15px] font-medium">{num(i.on_hand)}<span className="text-muted"> / {num(i.reorder_point)}</span></div>
                      <div className="num text-xs font-medium text-maroon">Order {num(suggestedOrderQty({ ...i, lead_time_days: i.supplier?.lead_time_days ?? 7 }))}</div>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.35fr_1fr]">
        <Card title="Act now" sub="Expired, or expiring in the next 30 days" action={<span className="num rounded-full bg-paper px-3 py-1 text-sm font-medium">{actNow.length}</span>}>
          {actNow.length === 0 ? <Empty>Nothing expired or close to expiry.</Empty> : (
            <div className="overflow-x-auto pb-2">
              <table className="w-full min-w-[560px]">
                <thead><tr className="border-y border-line bg-paper/50"><th className={th}>Item</th><th className={th}>Expiry</th><th className={`${th} text-right`}>Qty</th><th className={`${th} text-right`}>Value</th></tr></thead>
                <tbody>
                  {actNow.map((b) => {
                    const it = byId.get(b.item_id);
                    const d = daysUntil(b.expiry_date, today);
                    return (
                      <tr key={b.id} className="border-b border-line last:border-0">
                        <td className={td}>
                          <Link href={`/stock/${b.item_id}`} className="font-medium hover:underline">{it ? itemLabel(it) : "Item"}</Link>
                          <div className="mono mt-0.5 text-xs text-muted">{b.batch_no}</div>
                        </td>
                        <td className={td}>
                          <div className="flex items-center gap-2"><ExpiryChip expiry={b.expiry_date} today={today} /><span className="num text-sm text-muted">{d <= 0 ? date(b.expiry_date) : `in ${d} days`}</span></div>
                        </td>
                        <td className={`${td} num text-right`}>{num(b.qty_remaining)}</td>
                        <td className={`${td} num text-right font-medium`}>{money(b.qty_remaining * b.unit_cost)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card title="Recent activity" action={<Link href="/activity" className="flex items-center gap-1 text-sm font-medium hover:underline">Activity log <IconArrow className="h-4 w-4" /></Link>}>
          <MovementList rows={recent.rows} compact />
        </Card>
      </div>

      <p className="mt-8 text-center text-xs text-muted">Signed in as {profile.full_name || "user"} · Demo data, fictional clinic</p>
    </>
  );
}

function Mini({ k, v }: { k: string; v: string }) {
  return <div><div className="text-sm text-muted">{k}</div><div className="num mt-1 text-lg font-medium">{v}</div></div>;
}
