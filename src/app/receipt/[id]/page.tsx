import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getCustomers, getItems, getProfilesMap, getSale } from "@/lib/data";
import { dateTime, doctorLabel, money } from "@/lib/format";
import { AutoPrint } from "./AutoPrint";

export const metadata = { title: "Receipt" };

export default function ReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  return <Suspense fallback={null}><Receipt params={params} /></Suspense>;
}

async function Receipt({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [bill, items, people, customers] = await Promise.all([getSale(id), getItems(), getProfilesMap(), getCustomers()]);
  if (!bill) notFound();
  const { sale, lines } = bill;
  const byId = new Map(items.map((i) => [i.id, i]));
  // one row per item even when FEFO split it across batches
  const rows = new Map<string, { name: string; qty: number; unit: string; amount: number; disc: number }>();
  for (const l of lines) {
    const it = byId.get(l.item_id);
    const r = rows.get(l.item_id) ?? { name: it ? [it.name, it.strength].filter(Boolean).join(" ") : "Item", qty: 0, unit: it?.unit ?? "", amount: 0, disc: l.discount_pct };
    r.qty += l.qty; r.amount += l.line_total;
    rows.set(l.item_id, r);
  }
  const customer = customers.find((c) => c.id === sale.customer_id);
  const change = sale.cash_received != null ? sale.cash_received - sale.paid_cash : 0;

  return (
    <div className="receipt mx-auto my-6 w-[80mm] bg-white p-4 font-mono text-[12px] leading-snug text-black print:my-0">
      <AutoPrint />
      <div className="text-center">
        <div className="text-[15px] font-bold">DEMO MEDICAL STORE</div>
        <div>Fictional address · Demo only</div>
        <div>Ph 0300-0000000</div>
      </div>
      <div className="my-2 border-t border-dashed border-black" />
      <div className="flex justify-between"><span>Bill #{sale.bill_no}</span><span>{dateTime(sale.created_at)}</span></div>
      <div>Cashier: {(people.get(sale.user_id)?.full_name ?? "").replace(" (DEMO)", "")}</div>
      {customer && <div>Customer: {customer.name}</div>}
      {sale.patient_name && <div>Patient: {sale.patient_name} · {doctorLabel(sale.doctor_name)}</div>}
      <div className="my-2 border-t border-dashed border-black" />
      {[...rows.values()].map((r, i) => (
        <div key={i} className="mb-1">
          <div>{r.name}</div>
          <div className="flex justify-between pl-2"><span>{r.qty} {r.unit}{r.disc > 0 ? ` (-${r.disc}%)` : ""}</span><span>{money(r.amount)}</span></div>
        </div>
      ))}
      <div className="my-2 border-t border-dashed border-black" />
      <Row k="Subtotal" v={money(sale.subtotal)} />
      {sale.bill_discount > 0 && <Row k="Discount" v={`-${money(sale.bill_discount)}`} />}
      {sale.tax > 0 && <Row k="Tax" v={money(sale.tax)} />}
      <div className="flex justify-between text-[15px] font-bold"><span>TOTAL</span><span>{money(sale.total)}</span></div>
      {sale.paid_cash > 0 && <Row k="Cash" v={money(sale.paid_cash)} />}
      {sale.paid_card > 0 && <Row k="Card" v={money(sale.paid_card)} />}
      {sale.paid_credit > 0 && <Row k="Udhaar" v={money(sale.paid_credit)} />}
      {sale.cash_received != null && <><Row k="Received" v={money(sale.cash_received)} /><Row k="Change" v={money(change)} /></>}
      <div className="my-2 border-t border-dashed border-black" />
      <div className="text-center">Medicines can be returned within 7 days with this bill.<br />Fridge items and opened strips are not returnable.<br />DEMO RECEIPT · NOT A REAL SALE</div>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return <div className="flex justify-between"><span>{k}</span><span>{v}</span></div>;
}
