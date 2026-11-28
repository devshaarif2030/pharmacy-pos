import Link from "next/link";
import { redirect } from "next/navigation";
import { Card, Empty, PageHeader, Segmented, td, th } from "@/components/ui";
import { getCustomers, getMe, getProfilesMap, getReturnsForDay, getSales } from "@/lib/data";
import { dateTime, money } from "@/lib/format";
import { todayISO } from "@/lib/stock/engine";
import { can } from "@/lib/types";

export const metadata = { title: "Sales" };

const shiftDay = (iso: string, days: number) => new Date(new Date(iso + "T00:00:00Z").getTime() + days * 86_400_000).toISOString().slice(0, 10);

export default async function SalesPage({ searchParams }: { searchParams: Promise<{ day?: string; q?: string }> }) {
  const { profile } = await getMe();
  if (!can.sell(profile.role)) redirect("/");
  const sp = await searchParams;
  const today = todayISO();
  const day = sp.day && /^\d{4}-\d{2}-\d{2}$/.test(sp.day) ? sp.day : today;
  const q = sp.q?.trim();
  const [sales, returns, people, customers] = await Promise.all([
    getSales(q ? { q } : { day }), getReturnsForDay(day), getProfilesMap(), getCustomers(),
  ]);
  const cust = new Map(customers.map((c) => [c.id, c.name]));
  const sum = (k: "total" | "paid_cash" | "paid_card" | "paid_credit") => sales.reduce((s, x) => s + x[k], 0);
  const refunds = returns.reduce((s, r) => s + r.total, 0);

  return (
    <>
      <PageHeader title="Sales" sub="Every bill, with how it was paid. Open a bill to print it again or take a return." />
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Segmented items={[
          { href: `/sales?day=${shiftDay(today, -1)}`, label: "Yesterday", active: !q && day === shiftDay(today, -1) },
          { href: "/sales", label: "Today", active: !q && day === today },
        ]} />
        <form className="flex gap-2">
          <input type="date" name="day" defaultValue={day} className="h-10 rounded-full border border-line px-4 text-sm" />
          <button className="h-10 rounded-full border border-line px-4 text-sm">Go</button>
        </form>
        <form className="ml-auto">
          <input name="q" defaultValue={q} placeholder="Bill number" inputMode="numeric" className="h-10 w-40 rounded-full border border-line px-4 text-sm" />
        </form>
      </div>

      {!q && (
        <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <Stat label="Net sales" value={money(sum("total") - refunds)} dark />
          <Stat label={`Bills (${sales.length})`} value={money(sum("total"))} />
          <Stat label="Cash" value={money(sum("paid_cash"))} />
          <Stat label="Card" value={money(sum("paid_card"))} />
          <Stat label="Udhaar" value={money(sum("paid_credit"))} sub={refunds ? `Returns ${money(refunds)}` : undefined} />
        </div>
      )}

      <Card>
        {sales.length === 0 ? <Empty>No bills {q ? `with number ${q}` : "on this day"}.</Empty> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px]">
              <thead><tr className="border-b border-line">
                <th className={th}>Bill</th><th className={th}>Time</th><th className={th}>Customer</th><th className={th}>By</th>
                <th className={th}>Paid</th><th className={`${th} text-right`}>Total</th>
              </tr></thead>
              <tbody>
                {sales.map((s) => (
                  <tr key={s.id} className="border-b border-line last:border-0 hover:bg-paper/50">
                    <td className={td}><Link href={`/sales/${s.id}`} className="num font-semibold underline-offset-4 hover:underline">#{s.bill_no}</Link></td>
                    <td className={`${td} text-muted`}>{dateTime(s.created_at)}</td>
                    <td className={td}>{s.customer_id ? cust.get(s.customer_id) : <span className="text-muted">Walk-in</span>}{s.patient_name && <div className="text-xs text-muted">Rx: {s.patient_name}</div>}</td>
                    <td className={`${td} text-muted`}>{(people.get(s.user_id)?.full_name ?? "").replace(" (DEMO)", "")}</td>
                    <td className={`${td} text-sm`}>{[s.paid_cash && "Cash", s.paid_card && "Card", s.paid_credit && "Udhaar"].filter(Boolean).join(" + ") || "Cash"}</td>
                    <td className={`${td} num text-right font-semibold`}>{money(s.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}

function Stat({ label, value, sub, dark }: { label: string; value: string; sub?: string; dark?: boolean }) {
  return (
    <div className={`rounded-3xl p-5 ${dark ? "glow text-white" : "border border-line bg-card"}`}>
      <div className={`text-sm ${dark ? "text-white/70" : "text-muted"}`}>{label}</div>
      <div className="num mt-2 text-2xl font-light tracking-tight">{value}</div>
      {sub && <div className={`mt-1 text-xs ${dark ? "text-white/70" : "text-muted"}`}>{sub}</div>}
    </div>
  );
}
