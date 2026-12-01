import Link from "next/link";
import { AreaChart, Donut, Sparkline } from "@/components/DashCharts";
import { IconArrow } from "@/components/icons";
import { Empty } from "@/components/ui";
import { getActiveBatches, getDailyDispensed, getItems, getMe, getReceivedSince, getReturnsForDay, getSales } from "@/lib/data";
import { date, itemLabel, longDate, money, num, storeHour, storeToday } from "@/lib/format";
import { daysUntil, expiryBucket, needsReorder, todayISO, type ExpiryBucket } from "@/lib/stock/engine";
import { can, ROLE_LABEL } from "@/lib/types";

export const metadata = { title: "Dashboard" };

const card = "min-w-0 rounded-[20px] border border-line bg-card px-6 py-[22px] shadow-[0_1px_2px_rgb(20_18_10/0.03)]";
const hh = (h: number) => `${String(h).padStart(2, "0")}:00`;
const usd0 = (n: number) => money(n).replace(/\.00$/, "");

export default async function Dashboard() {
  const { profile } = await getMe(); // dynamic access first, then the date
  const now = new Date();
  const today = todayISO();
  const seller = can.sell(profile.role);
  const [items, batches, daily, received7, sales, returns] = await Promise.all([
    getItems(), getActiveBatches(), getDailyDispensed(30), getReceivedSince(7),
    seller ? getSales({ day: storeToday() }) : Promise.resolve([]), seller ? getReturnsForDay(storeToday()) : Promise.resolve([]),
  ]);
  const byId = new Map(items.map((i) => [i.id, i]));

  // Sales today
  const sold = sales.reduce((s, x) => s + x.total, 0);
  const refunds = returns.reduce((s, r) => s + r.total, 0);
  const pay = {
    card: sales.reduce((s, x) => s + x.paid_card, 0),
    cash: sales.reduce((s, x) => s + x.paid_cash, 0),
    credit: sales.reduce((s, x) => s + x.paid_credit, 0),
  };
  const pct = (v: number) => (sold > 0 ? `${Math.round((v / sold) * 100)}%` : "0%");
  const hourly = new Map<number, number>();
  for (const s of sales) hourly.set(storeHour(s.created_at), (hourly.get(storeHour(s.created_at)) ?? 0) + s.total);
  const hours = [...hourly.keys()];
  const nowHour = storeHour(now.toISOString());
  const from = Math.min(...hours, nowHour), to = Math.max(...hours, nowHour);
  const hourPoints = sales.length ? Array.from({ length: Math.max(2, to - from + 1) }, (_, k) => ({ label: hh(from + k), value: Math.round((hourly.get(from + k) ?? 0) * 100) / 100 })) : [];
  const peakHour = hourPoints.reduce((b, p) => (p.value > b.value ? p : b), { label: "", value: 0 });

  // Stock and expiry
  const buckets: Record<ExpiryBucket, { qty: number; value: number; batches: number }> = {
    expired: { qty: 0, value: 0, batches: 0 }, "30": { qty: 0, value: 0, batches: 0 },
    "60": { qty: 0, value: 0, batches: 0 }, "90": { qty: 0, value: 0, batches: 0 }, ok: { qty: 0, value: 0, batches: 0 },
  };
  const byCat = new Map<string, number>();
  for (const b of batches) {
    const k = expiryBucket(b.expiry_date, today);
    const v = b.qty_remaining * b.unit_cost;
    buckets[k].qty += b.qty_remaining; buckets[k].value += v; buckets[k].batches += 1;
    const cat = byId.get(b.item_id)?.category;
    if (k !== "expired" && cat) byCat.set(cat, (byCat.get(cat) ?? 0) + v);
  }
  const totalValue = Object.values(buckets).reduce((s, x) => s + x.value, 0);
  const usableValue = totalValue - buckets.expired.value;
  const cats = [...byCat.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  const reorder = items.filter(needsReorder).sort((a, b) => a.on_hand / Math.max(1, a.reorder_point) - b.on_hand / Math.max(1, b.reorder_point));
  const outOfStock = items.filter((i) => i.on_hand === 0).length;
  const actNow = batches.filter((b) => ["expired", "30"].includes(expiryBucket(b.expiry_date, today))).sort((a, b) => a.expiry_date.localeCompare(b.expiry_date));
  const units30 = daily.reduce((s, d) => s + d.units, 0);
  const peakDay = daily.reduce((b, d) => (d.units > b.units ? d : b), { day: "", units: 0 });
  const runway: { k: ExpiryBucket; label: string; color: string; text?: string }[] = [
    { k: "expired", label: "Expired", color: "#c0362c" },
    { k: "30", label: "Within 30 days", color: "#7f1d2d" },
    { k: "60", label: "31 to 60 days", color: "#a3354a" },
    { k: "90", label: "61 to 90 days", color: "#e6aab4", text: "#5a1220" },
    { k: "ok", label: "Later", color: "#ece7de", text: "#4b4a44" },
  ];

  const kpis = [
    seller
      ? { label: "Today's sales", dot: "#e6aab4", value: money(sold - refunds), sub: `${num(sales.length)} bills · average ${money(sales.length ? sold / sales.length : 0)} · ${refunds ? `${money(refunds)} returned` : "no returns"}`, dark: true }
      : { label: "Deliveries this week", dot: "#e6aab4", value: num(received7), sub: `${num(batches.length)} batches in stock`, dark: true },
    { label: "Usable stock value", dot: "#7f1d2d", value: money(usableValue), sub: `${num(items.length)} items · ${num(batches.length)} batches in stock` },
  ];

  return (
    <>
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[34px] font-semibold leading-tight tracking-[-0.03em]">Welcome back, {ROLE_LABEL[profile.role] ?? "there"}</h1>
          <p className="mt-2 text-[15px] text-muted">{longDate(now)}{seller ? ` · ${num(sales.length)} bills so far` : ` · ${num(reorder.length)} items to reorder`}</p>
        </div>
        <div className="no-print flex flex-wrap gap-2.5">
          {can.stock(profile.role) && <Link href="/receive" className="inline-flex h-11 items-center rounded-xl border border-line bg-card px-[18px] text-sm font-medium hover:border-ink/20">Receive stock</Link>}
          {seller && (
            <Link href="/pos" className="inline-flex h-11 items-center gap-2 rounded-xl bg-maroon px-[18px] text-sm font-medium text-white shadow-[0_6px_16px_-6px_rgb(127_29_45/0.55)] hover:bg-maroon-2">
              New sale <span className="rounded-[5px] border border-white/60 px-1.5 text-[11px] opacity-80">F2</span>
            </Link>
          )}
        </div>
      </div>

      {/* KPI row */}
      <div className="grid gap-[18px] sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((k) => (
          <section key={k.label} className={`${card} ${k.dark ? "relative overflow-hidden border-ink bg-ink text-white" : ""}`}>
            {k.dark && <span className="pointer-events-none absolute -right-16 -top-16 h-52 w-52 rounded-full bg-[radial-gradient(circle,rgb(163_53_74/0.55),transparent_70%)]" />}
            <div className={`flex items-center gap-2 text-[13px] ${k.dark ? "text-[#b9b6ad]" : "text-muted"}`}><span className="h-2 w-2 rounded-full" style={{ background: k.dot }} />{k.label}</div>
            <div className="num mt-3 whitespace-nowrap text-[34px] font-semibold leading-none tracking-[-0.035em]">{k.value}</div>
            <div className={`mt-2.5 text-[12.5px] ${k.dark ? "text-[#b9b6ad]" : "text-muted"}`}>{k.sub}</div>
          </section>
        ))}
        <section className={card}>
          <div className="flex items-center gap-2 text-[13px] text-muted"><span className="h-2 w-2 rounded-full bg-[#c98a95]" />Units sold per day<span className="ml-auto rounded-full bg-paper px-2.5 py-0.5 text-[11.5px] font-semibold text-ink/70">30-day avg</span></div>
          <div className="flex items-end justify-between">
            <div className="num mt-3 text-[34px] font-semibold leading-none tracking-[-0.035em]">{num(Math.round(units30 / 30))}</div>
            <Sparkline values={daily.slice(-7).map((d) => d.units)} />
          </div>
          <div className="mt-2.5 text-[12.5px] text-muted">{num(units30)} units in 30 days{peakDay.units ? ` · peak ${num(peakDay.units)} on ${date(peakDay.day).slice(0, 6)}` : ""}</div>
        </section>
        <Link href="/reorder" className={`${card} transition hover:border-ink/20`}>
          <div className="flex items-center gap-2 text-[13px] text-muted"><span className="h-2 w-2 rounded-full bg-amber" />Needs reorder{outOfStock > 0 && <span className="ml-auto rounded-full bg-expired-soft px-2.5 py-0.5 text-[11.5px] font-semibold text-[#c0362c]">{outOfStock} out of stock</span>}</div>
          <div className="num mt-3 text-[34px] font-semibold leading-none tracking-[-0.035em]">{num(reorder.length)} <span className="text-base font-medium tracking-normal text-muted">items</span></div>
          <div className="mt-2.5 text-[12.5px] text-muted">At or below reorder point · {num(received7)} deliveries this week</div>
        </Link>
      </div>

      {/* Chart row */}
      <div className="mt-[18px] grid gap-[18px] xl:grid-cols-[1.75fr_1fr]">
        <section className={card}>
          {seller ? (
            <>
              <Head title="Sales today by hour" sub={sales.length ? `Peak hour ${peakHour.label} with ${money(peakHour.value)}` : "No bills yet today"} action={<Link href="/sales" className="text-[12.5px] font-medium text-maroon hover:underline">All sales</Link>} />
              {sales.length ? <AreaChart points={hourPoints} fmt={usd0} peakLabel={(i) => `${hourPoints[i].label} to ${hh(from + i + 1)}`} /> : <Empty>Sales will show here as bills are made.</Empty>}
            </>
          ) : (
            <>
              <Head title="Units sold per day" sub="Last 30 days" />
              <AreaChart points={daily.map((d) => ({ label: date(d.day).slice(0, 6), value: d.units }))} fmt={(n) => num(Math.round(n))} peakLabel={(i) => date(daily[i].day)} />
            </>
          )}
        </section>

        {seller ? (
          <section className={card}>
            <Head title="Payment split" sub={`Where today's ${money(sold)} came from`} />
            <div className="flex flex-wrap items-center gap-6">
              <Donut parts={[{ value: pay.card, color: "#7f1d2d" }, { value: pay.cash, color: "#e6aab4" }, { value: pay.credit, color: "#c9a66b" }]} centre={num(sales.length)} caption="bills today" />
              <div className="flex min-w-[200px] flex-1 flex-col gap-3">
                <Legend color="#7f1d2d" label="Card" value={money(pay.card)} note={pct(pay.card)} />
                <Legend color="#e6aab4" label="Cash" value={money(pay.cash)} note={pct(pay.cash)} />
                <Legend color={pay.credit ? "#c9a66b" : "#e9e4db"} label="Credit" value={money(pay.credit)} note={pct(pay.credit)} />
                <Legend color="#e9e4db" label="Returns" value={money(refunds)} note={num(returns.length)} />
              </div>
            </div>
            <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-dashed border-line bg-[#faf7f2] px-3 py-2.5 text-[12.5px] text-ink/75">
              Average bill today<b className="num ml-auto font-semibold text-ink">{money(sales.length ? sold / sales.length : 0)}</b>
            </div>
          </section>
        ) : (
          <section className={card}>
            <Head title="This week" sub="Store room at a glance" />
            <div className="grid grid-cols-2 gap-4">
              <Stat k="Deliveries" v={num(received7)} />
              <Stat k="Batches in stock" v={num(batches.length)} />
              <Stat k="Out of stock" v={num(outOfStock)} />
              <Stat k="Expired batches" v={num(buckets.expired.batches)} />
            </div>
          </section>
        )}
      </div>

      {/* Expiry and category */}
      <div className="mt-[18px] grid gap-[18px] xl:grid-cols-[1.75fr_1fr]">
        <section className={card}>
          <Head title="Expiry runway" sub={`Stock value at cost, by how soon it expires · ${money(totalValue)} total`} action={<Link href="/stock" className="text-[12.5px] font-medium text-maroon hover:underline">Open stock</Link>} />
          {totalValue > 0 && (
            <div className="mb-[18px] mt-1.5 flex h-[46px] gap-[3px] overflow-hidden rounded-xl">
              {runway.map((r) => buckets[r.k].value > 0 && (
                <div key={r.k} className="num flex items-end overflow-hidden whitespace-nowrap px-2.5 pb-[7px] text-xs font-semibold" style={{ flex: buckets[r.k].value, minWidth: 34, background: r.color, color: r.text ?? "#fff" }}>
                  {Math.round((buckets[r.k].value / totalValue) * 100)}%
                </div>
              ))}
            </div>
          )}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
            {runway.map((r) => (
              <div key={r.k} className="border-l-[3px] py-0.5 pl-2.5" style={{ borderColor: r.k === "ok" ? "#d9d3c8" : r.color }}>
                <div className="text-xs text-muted">{r.label}</div>
                <div className="num mt-1 text-[17px] font-semibold tracking-tight">{money(buckets[r.k].value)}</div>
                <div className="num mt-0.5 text-[11.5px] text-muted">{num(buckets[r.k].batches)} batches · {num(buckets[r.k].qty)} units</div>
              </div>
            ))}
          </div>
        </section>
        <section className={card}>
          <Head title="Stock by category" sub="Top 6 by value at cost" />
          <div className="flex flex-col gap-[13px]">
            {cats.map(([name, v], i) => (
              <div key={name} className="grid grid-cols-[110px_1fr_76px] items-center gap-3 text-[13px]">
                <span className="truncate">{name}</span>
                <div className="h-2.5 overflow-hidden rounded-full bg-[#f2ede5]"><div className="h-full rounded-full bg-maroon" style={{ width: `${(v / cats[0][1]) * 100}%`, opacity: 1 - i * 0.11 }} /></div>
                <b className="num text-right font-semibold">{money(v)}</b>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Tables */}
      <div className="mt-[18px] grid gap-[18px] xl:grid-cols-[1.15fr_1fr]">
        <section className={card}>
          <Head title="Reorder now" sub={`${num(reorder.length)} items at or below reorder point · most urgent first`} action={can.stock(profile.role) ? <Link href="/reorder" className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-[12.5px] font-medium text-maroon hover:underline">Reorder list <IconArrow className="h-3.5 w-3.5" /></Link> : undefined} />
          {reorder.length === 0 ? <Empty>Every item is above its reorder point.</Empty> : (
            <div className="overflow-x-auto">
              <table className="w-full text-[13.5px]">
                <thead><tr><Th>Item</Th><Th hide>Stock level</Th><Th right>On hand</Th><Th right hide>Reorder at</Th><Th right>Used 30d</Th></tr></thead>
                <tbody>
                  {reorder.slice(0, 6).map((i) => {
                    const p = i.on_hand / Math.max(1, i.reorder_point);
                    const col = i.on_hand === 0 ? "#c0362c" : p < 0.3 ? "#7f1d2d" : "#b86b12";
                    return (
                      <tr key={i.id} className="border-t border-[#f0ebe3]">
                        <td className="py-3"><Link href={`/stock/${i.id}`} className="font-medium hover:underline">{itemLabel(i)}</Link><div className="mt-0.5 text-[11.5px] capitalize text-muted">{i.form}</div></td>
                        <td className="hidden py-3 sm:table-cell">
                          <div className="flex items-center gap-2.5">
                            <div className="h-1.5 w-28 overflow-hidden rounded-full bg-[#f2ede5]"><div className="h-full rounded-full" style={{ width: `${Math.max(2, Math.min(100, p * 100))}%`, background: col }} /></div>
                            {i.on_hand === 0 ? <span className="rounded-full bg-expired-soft px-2 py-0.5 text-[11px] font-semibold text-[#c0362c]">Out</span> : <span className="num text-[11.5px] text-muted">{Math.round(p * 100)}%</span>}
                          </div>
                        </td>
                        <td className="num py-3 pl-3 text-right font-semibold" style={{ color: i.on_hand === 0 ? "#c0362c" : undefined }}>{num(i.on_hand)}</td>
                        <td className="num hidden py-3 text-right sm:table-cell">{num(i.reorder_point)}</td>
                        <td className="num py-3 text-right">{num(i.used_30d ?? 0)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
        <section className={card}>
          <Head title="Act now" sub="Expired or expiring within 30 days" action={<span className="num rounded-full bg-paper px-2.5 py-0.5 text-xs font-semibold">{actNow.length}</span>} />
          {actNow.length === 0 ? <Empty>Nothing expired or close to expiry.</Empty> : (
            <div className="overflow-x-auto">
              <table className="w-full text-[13.5px]">
                <thead><tr><Th>Batch</Th><Th>Expiry</Th><Th right hide>Qty</Th><Th right>Value</Th></tr></thead>
                <tbody>
                  {actNow.slice(0, 8).map((b) => {
                    const it = byId.get(b.item_id);
                    const d = daysUntil(b.expiry_date, today);
                    const short = date(b.expiry_date).slice(0, 6);
                    return (
                      <tr key={b.id} className="border-t border-[#f0ebe3]">
                        <td className="py-3"><Link href={`/stock/${b.item_id}`} className="font-medium hover:underline">{it ? itemLabel(it) : "Item"}</Link><div className="mono mt-0.5 text-[11.5px] text-muted">{b.batch_no}</div></td>
                        <td className="py-3">{d <= 0
                          ? <span className="whitespace-nowrap rounded-full bg-expired-soft px-2 py-0.5 text-[11px] font-semibold text-[#c0362c]">Expired {short}</span>
                          : <span className="whitespace-nowrap rounded-full bg-amber-soft px-2 py-0.5 text-[11px] font-semibold text-amber">{short} · {d}d</span>}</td>
                        <td className="num hidden py-3 text-right sm:table-cell">{num(b.qty_remaining)}</td>
                        <td className="num py-3 pl-3 text-right font-semibold">{money(b.qty_remaining * b.unit_cost)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </>
  );
}

function Head({ title, sub, action }: { title: string; sub?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <div><h2 className="text-base font-semibold tracking-tight">{title}</h2>{sub && <p className="mt-1 text-[12.5px] text-muted">{sub}</p>}</div>
      {action}
    </div>
  );
}

function Legend({ color, label, value, note }: { color: string; label: string; value: string; note: string }) {
  return (
    <div className="flex items-center gap-2.5 text-[13.5px]">
      <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: color }} />{label}
      <b className="num ml-auto font-semibold">{value}</b><em className="num w-12 text-right text-[12.5px] not-italic text-muted">{note}</em>
    </div>
  );
}

function Stat({ k, v }: { k: string; v: string }) {
  return <div className="rounded-xl bg-paper px-4 py-3"><div className="text-xs text-muted">{k}</div><div className="num mt-1 text-2xl font-semibold tracking-tight">{v}</div></div>;
}

function Th({ children, right, hide }: { children: React.ReactNode; right?: boolean; hide?: boolean }) {
  return <th className={`${hide ? "hidden sm:table-cell " : ""}pb-2.5 text-[11.5px] font-medium uppercase tracking-[0.05em] text-muted ${right ? "pl-3 text-right" : "text-left"}`}>{children}</th>;
}
