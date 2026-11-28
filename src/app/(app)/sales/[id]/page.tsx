import Link from "next/link";
import { notFound } from "next/navigation";
import { ReturnForm } from "@/components/pos/ReturnForm";
import { IconPrint } from "@/components/icons";
import { Card, PageHeader, td, th } from "@/components/ui";
import { getBatchesByIds, getCustomers, getItems, getMe, getProfilesMap, getSale } from "@/lib/data";
import { date, dateTime, doctorLabel, itemLabel, money, storeDay } from "@/lib/format";
import { storeToday } from "@/lib/format";
import { can } from "@/lib/types";

export const metadata = { title: "Bill" };

export default async function BillPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [{ profile }, bill, items, people, customers] = await Promise.all([getMe(), getSale(id), getItems(), getProfilesMap(), getCustomers()]);
  if (!bill) notFound();
  const { sale, lines, returns } = bill;
  const batches = await getBatchesByIds(lines.map((l) => l.batch_id));
  const itemById = new Map(items.map((i) => [i.id, i]));
  const returned = new Map<number, number>();
  for (const r of returns) for (const x of r.sale_return_lines) returned.set(x.sale_line_id, (returned.get(x.sale_line_id) ?? 0) + x.qty);
  const customer = customers.find((c) => c.id === sale.customer_id);
  const sameDay = storeDay(sale.created_at) === storeToday();
  const canReturn = can.sell(profile.role) && (sameDay || can.oldReturns(profile.role));

  return (
    <>
      <PageHeader
        title={`Bill #${sale.bill_no}`}
        sub={`${dateTime(sale.created_at)} · by ${(people.get(sale.user_id)?.full_name ?? "").replace(" (DEMO)", "")} · ${customer?.name ?? "Walk-in"}`}
        actions={<>
          <Link href="/sales" className="inline-flex h-11 items-center rounded-full border border-line px-5 text-[15px]">All sales</Link>
          <a href={`/receipt/${sale.id}`} target="_blank" className="inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-[15px] font-medium text-white"><IconPrint className="h-4 w-4" /> Print receipt</a>
        </>}
      />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px] 2xl:grid-cols-[minmax(0,1fr)_380px]">
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px]">
              <thead><tr className="border-b border-line">
                <th className={th}>Item and batch</th><th className={`${th} text-right`}>Qty</th>
                <th className={`${th} text-right`}>Price</th><th className={`${th} text-right`}>Amount</th>
              </tr></thead>
              <tbody>
                {lines.map((l) => {
                  const it = itemById.get(l.item_id); const b = batches.get(l.batch_id); const r = returned.get(l.id) ?? 0;
                  return (
                    <tr key={l.id} className="border-b border-line last:border-0">
                      <td className={td}>{it ? itemLabel(it) : "Item"}{l.discount_pct > 0 && <span className="ml-2 text-xs text-muted">−{l.discount_pct}%</span>}
                        {b && <div className="text-xs text-muted"><span className="mono">{b.batch_no}</span> · exp {date(b.expiry_date)}</div>}
                        {r > 0 && <div className="text-xs text-expired">{r} returned</div>}</td>
                      <td className={`${td} num whitespace-nowrap text-right`}>{l.qty} {it?.unit}</td>
                      <td className={`${td} num text-right text-muted`}>{money(l.unit_price)}</td>
                      <td className={`${td} num text-right font-medium`}>{money(l.line_total)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <dl className="num space-y-1.5 border-t border-line px-7 py-5 text-[15px]">
            <Line k="Subtotal" v={money(sale.subtotal)} />
            {sale.bill_discount > 0 && <Line k="Bill discount" v={`−${money(sale.bill_discount)}`} />}
            {sale.tax > 0 && <Line k="Tax" v={money(sale.tax)} />}
            <div className="flex justify-between pt-2 text-xl font-semibold"><dt>Total</dt><dd>{money(sale.total)}</dd></div>
            <Line k="Paid" v={[sale.paid_cash && `Cash ${money(sale.paid_cash)}`, sale.paid_card && `Card ${money(sale.paid_card)}`, sale.paid_credit && `Udhaar ${money(sale.paid_credit)}`].filter(Boolean).join(" · ") || "Cash"} />
            {sale.cash_received != null && <Line k="Cash received / change" v={`${money(sale.cash_received)} / ${money(sale.cash_received - sale.paid_cash)}`} />}
            {sale.patient_name && <Line k="Prescription" v={`${sale.patient_name} · ${doctorLabel(sale.doctor_name)}`} />}
          </dl>
        </Card>

        <div className="space-y-6">
          {returns.length > 0 && (
            <Card title="Returns">
              <ul className="px-7 pb-6">
                {returns.map((r) => (
                  <li key={r.id} className="flex justify-between border-b border-line py-2.5 text-sm last:border-0">
                    <span>Return #{r.return_no} · {dateTime(r.created_at)} · {r.refund_method === "credit" ? "udhaar" : r.refund_method}</span>
                    <span className="num font-medium text-expired">−{money(r.total)}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          <Card title="Take a return" sub={canReturn ? "Stock goes back to the same batch. The refund keeps the bill discount in proportion." : "Only the pharmacist or owner can return an older bill."}>
            {canReturn && (
              <div className="px-7 pb-7">
                <ReturnForm saleId={sale.id} hasCustomer={!!sale.customer_id}
                  lines={lines.map((l) => {
                    const it = itemById.get(l.item_id);
                    return { id: l.id, label: it ? itemLabel(it) : "Item", unit: it?.unit ?? "", left: l.qty - (returned.get(l.id) ?? 0) };
                  }).filter((l) => l.left > 0)} />
              </div>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}

function Line({ k, v }: { k: string; v: string }) {
  return <div className="flex justify-between gap-4"><dt className="text-muted">{k}</dt><dd className="text-right">{v}</dd></div>;
}
