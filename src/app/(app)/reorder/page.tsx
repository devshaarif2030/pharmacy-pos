import { redirect } from "next/navigation";
import { can } from "@/lib/types";
import Link from "next/link";
import { IconDownload } from "@/components/icons";
import { btn, Card, Empty, PageHeader, td, th } from "@/components/ui";
import { getItems, getMe } from "@/lib/data";
import { date, itemLabel, money, num } from "@/lib/format";
import { buildReorder, lastUnitCosts } from "@/lib/reorder";
import { COVER_DAYS, todayISO } from "@/lib/stock/engine";
import { PrintButton } from "./PrintButton";

export const metadata = { title: "Reorder list" };

export default async function ReorderPage() {
  const [{ supabase, profile }, items] = await Promise.all([getMe(), getItems()]);
  if (!can.stock(profile.role)) redirect("/");
  const groups = buildReorder(items, await lastUnitCosts(supabase));
  const total = groups.reduce((s, g) => s + g.lines.reduce((a, l) => a + l.est_cost, 0), 0);
  const count = groups.reduce((s, g) => s + g.lines.length, 0);

  return (
    <>
      <PageHeader
        title="Reorder list"
        sub={`${count} items at or below reorder point · estimated ${money(total)} · ${date(todayISO())}`}
        actions={<><a href="/reorder/csv" className={btn.ghost}><IconDownload className="h-4 w-4" /> CSV</a><PrintButton /></>}
      />
      <p className="no-print -mt-3 mb-6 max-w-2xl text-xs text-muted">
        Suggested quantity covers the supplier&apos;s lead time plus {COVER_DAYS} days at the last 30 days&apos; usage, and is never below the item&apos;s standard order quantity.
      </p>

      {groups.length === 0 ? (
        <Card><Empty>Nothing to order. Every item is above its reorder point.</Empty></Card>
      ) : (
        <div className="space-y-6">
          {groups.map((g) => (
            <Card key={g.name} title={g.name} action={<span className="text-sm text-muted">{g.lead !== null ? `Lead time ${g.lead} days` : ""}{g.email ? ` · ${g.email}` : ""}</span>}>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px]">
                  <thead><tr className="border-y border-line bg-paper/50"><th className={th}>Item</th><th className={`${th} text-right`}>On hand</th><th className={`${th} text-right`}>Reorder at</th><th className={`${th} text-right`}>Used 30d</th><th className={`${th} text-right`}>Cover</th><th className={`${th} text-right`}>Order</th><th className={`${th} text-right`}>Est. cost</th></tr></thead>
                  <tbody>
                    {g.lines.map((l) => (
                      <tr key={l.id} className="border-b border-line last:border-0">
                        <td className={td}><Link href={`/stock/${l.id}`} className="font-medium hover:underline">{itemLabel(l)}</Link><div className="text-xs capitalize text-muted">{l.form}</div></td>
                        <td className={`${td} num text-right ${l.on_hand === 0 ? "font-semibold text-expired" : ""}`}>{num(l.on_hand)}</td>
                        <td className={`${td} num text-right text-muted`}>{num(l.reorder_point)}</td>
                        <td className={`${td} num text-right text-muted`}>{num(l.used_30d)}</td>
                        <td className={`${td} num text-right ${l.cover !== null && l.cover <= (g.lead ?? 7) ? "font-semibold text-d30" : "text-muted"}`}>{l.cover === null ? "-" : `${l.cover} d`}</td>
                        <td className={`${td} num text-right text-base font-medium text-maroon`}>{num(l.suggested)} <span className="text-xs font-normal text-muted">{l.unit}s</span></td>
                        <td className={`${td} num text-right`}>{money(l.est_cost)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
