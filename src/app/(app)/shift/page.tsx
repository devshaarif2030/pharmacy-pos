import { redirect } from "next/navigation";
import { CloseShiftForm, OpenShiftCard } from "@/components/pos/ShiftForms";
import { Card, Empty, PageHeader, td, th } from "@/components/ui";
import { getMe, getOpenShift, getProfilesMap, getSales, getShiftExpected, getShifts } from "@/lib/data";
import { dateTime, money } from "@/lib/format";
import { can } from "@/lib/types";

export const metadata = { title: "Cash shift" };

export default async function ShiftPage() {
  const { profile } = await getMe();
  if (!can.sell(profile.role)) redirect("/");
  const [shift, history, people] = await Promise.all([getOpenShift(), getShifts(15), getProfilesMap()]);
  const expected = shift ? await getShiftExpected(shift.id) : 0;
  const sales = shift ? (await getSales({ limit: 500 })).filter((s) => s.shift_id === shift.id) : [];
  const cashSales = sales.reduce((s, x) => s + x.paid_cash, 0);
  const closed = history.filter((h) => h.closed_at);

  return (
    <>
      <PageHeader title="Cash shift" sub="Open with the cash in the drawer, close with a count. Any short or extra cash is recorded." />
      {!shift ? (
        <div className="max-w-lg"><OpenShiftCard /></div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_420px]">
          <div className="glow rounded-3xl p-7 text-white">
            <div className="text-sm text-white/70">Open since {dateTime(shift.opened_at)}</div>
            <div className="mt-2 text-sm text-white/70">Cash that should be in the drawer</div>
            <div className="num mt-1 text-5xl font-light tracking-tight">{money(expected)}</div>
            <dl className="num mt-6 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
              <Kv k="Opening cash" v={money(shift.opening_cash)} />
              <Kv k="Cash sales" v={money(cashSales)} />
              <Kv k="Cash refunds" v={money(shift.opening_cash + cashSales - expected)} />
              <Kv k="Bills" v={String(sales.length)} />
            </dl>
          </div>
          <Card title="Close shift" sub="Count the notes and coins in the drawer.">
            <div className="px-7 pb-7"><CloseShiftForm expected={expected} /></div>
          </Card>
        </div>
      )}

      <Card className="mt-6" title="Past shifts">
        {closed.length === 0 ? <Empty>No closed shifts yet.</Empty> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px]">
              <thead><tr className="border-b border-line">
                <th className={th}>Who</th><th className={th}>Opened</th><th className={th}>Closed</th>
                <th className={`${th} text-right`}>Expected</th><th className={`${th} text-right`}>Counted</th><th className={`${th} text-right`}>Difference</th>
              </tr></thead>
              <tbody>
                {closed.map((h) => {
                  const d = (h.counted_cash ?? 0) - (h.expected_cash ?? 0);
                  return (
                    <tr key={h.id} className="border-b border-line last:border-0">
                      <td className={td}>{(people.get(h.user_id)?.full_name ?? "").replace(" (DEMO)", "")}</td>
                      <td className={`${td} text-muted`}>{dateTime(h.opened_at)}</td>
                      <td className={`${td} text-muted`}>{h.closed_at && dateTime(h.closed_at)}</td>
                      <td className={`${td} num text-right`}>{money(h.expected_cash ?? 0)}</td>
                      <td className={`${td} num text-right`}>{money(h.counted_cash ?? 0)}</td>
                      <td className={`${td} num text-right font-medium ${Math.abs(d) < 1 ? "text-leaf" : "text-expired"}`}>{Math.abs(d) < 1 ? "Matches" : money(d)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}

function Kv({ k, v }: { k: string; v: string }) {
  return <div><dt className="text-white/60">{k}</dt><dd className="mt-0.5 text-base">{v}</dd></div>;
}
