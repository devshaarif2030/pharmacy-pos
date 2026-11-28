"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { addCustomer, createSale } from "@/app/(app)/pos/actions";
import { IconPlus, IconPrint, IconSearch } from "@/components/icons";
import { btn, input, Notice } from "@/components/ui";
import { money, num } from "@/lib/format";
import {
  baseQty, cartProblems, lineTotal, limitsFor, listUnitPrice, payment, sellUnits, totals, unitsInCart, unitsPer,
  type CartItem, type CartLine, type SellUnit,
} from "@/lib/pos/cart";
import type { Role } from "@/lib/types";

export type PosItem = CartItem & {
  strength: string | null; generic_name: string | null; form: string; unit: string;
  barcode: string | null; rack: string | null; pack_label: string; next_expiry: string | null;
};
type Customer = { id: string; name: string; phone: string | null; credit_limit: number; balance: number };
type Pay = "cash" | "card" | "credit" | "split";
type Held = { id: string; at: number; label: string; lines: CartLine[]; customerId: string; doctor: string; patient: string; billDiscount: string };
type Done = { id: string; bill_no: number; total: number; cash: number; change: number };

const HOLD_KEY = "pos-held-bills";
const unitName = (u: SellUnit, i: PosItem) => (u === "pack" ? i.pack_label : u === "strip" ? "Strip" : i.unit[0].toUpperCase() + i.unit.slice(1));
const label = (i: PosItem) => [i.name, i.strength].filter(Boolean).join(" ");
const heldBill = (b: Omit<Held, "id" | "at">): Held => {
  const at = Date.now();
  return { ...b, id: String(at), at };
};
const n = (s: string) => (s.trim() === "" ? 0 : Number(s));

export function PosScreen({ items, customers: initialCustomers, role }: { items: PosItem[]; customers: Customer[]; role: Role }) {
  const lim = limitsFor(role);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const [lines, setLines] = useState<CartLine[]>([]);
  const [customers, setCustomers] = useState(initialCustomers);
  const [customerId, setCustomerId] = useState("");
  const [doctor, setDoctor] = useState("");
  const [patient, setPatient] = useState("");
  const [billDiscount, setBillDiscount] = useState("");
  const [pay, setPay] = useState<Pay>("cash");
  const [received, setReceived] = useState("");
  const [card, setCard] = useState("");
  const [credit, setCredit] = useState("");
  const [held, setHeld] = useState<Held[]>([]);
  const [error, setError] = useState("");
  const [done, setDone] = useState<Done | null>(null);
  const [newCust, setNewCust] = useState<{ name: string; phone: string } | null>(null);
  const [pending, start] = useTransition();
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // held bills live in this browser only; read them once after mount
    // eslint-disable-next-line react-hooks/set-state-in-effect
    try { setHeld(JSON.parse(localStorage.getItem(HOLD_KEY) ?? "[]")); } catch { /* ignore */ }
  }, []);
  const saveHeld = (h: Held[]) => { setHeld(h); localStorage.setItem(HOLD_KEY, JSON.stringify(h)); };

  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return [];
    const exact = items.filter((i) => i.barcode === s);
    if (exact.length) return exact;
    return items
      .filter((i) => `${i.name} ${i.strength ?? ""} ${i.generic_name ?? ""} ${i.rack ?? ""}`.toLowerCase().includes(s))
      .sort((a, b) => Number(b.name.toLowerCase().startsWith(s)) - Number(a.name.toLowerCase().startsWith(s)))
      .slice(0, 8);
  }, [q, items]);

  const t = totals(lines, n(billDiscount));
  const paidCard = pay === "card" ? t.total : pay === "split" ? n(card) : 0;
  const paidCredit = pay === "credit" ? t.total : pay === "split" ? n(credit) : 0;
  const cashDue = t.total - paidCard - paidCredit;
  const recv = pay === "card" || pay === "credit" || received.trim() === "" ? null : n(received);
  const p = payment(t.total, paidCard, paidCredit, recv);
  const needsRx = lines.some((l) => l.item.rx_required || l.item.controlled);
  const customer = customers.find((c) => c.id === customerId);
  const problems = cartProblems(lines, n(billDiscount), role, { doctor, patient });
  if (!p.ok) problems.push(cashDue < 0 ? "Card and credit are more than the total" : "Cash received is less than the cash due");
  if (paidCredit > 0 && !customer) problems.push("Choose a customer for udhaar");
  if (paidCredit > 0 && customer && role !== "owner" && customer.balance + paidCredit > customer.credit_limit)
    problems.push(`${customer.name} is over the credit limit of ${money(customer.credit_limit)}`);

  function add(i: PosItem, sellUnit: SellUnit = "pack") {
    setError("");
    if (i.on_hand <= 0) { setError(`${label(i)} is out of stock.`); return; }
    setLines((ls) => {
      const found = ls.find((l) => l.item.item_id === i.item_id && l.sellUnit === sellUnit);
      if (found) return ls.map((l) => (l === found ? { ...l, qty: l.qty + 1 } : l));
      // a pack bigger than what is left: start with a strip or a single unit
      let u = sellUnit;
      if (unitsPer(u, i) > i.on_hand - unitsInCart(ls, i.item_id)) u = sellUnits(i).includes("strip") && (i.strip_size ?? 1) <= i.on_hand ? "strip" : "unit";
      return [...ls, { key: `${i.item_id}-${u}-${Date.now()}`, item: i, sellUnit: u, qty: 1, discountPct: 0 }];
    });
    setQ("");
    setActive(0);
    searchRef.current?.focus();
  }
  const update = (key: string, patch: Partial<CartLine>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  const remove = (key: string) => setLines((ls) => ls.filter((l) => l.key !== key));

  function reset() {
    setLines([]); setCustomerId(""); setDoctor(""); setPatient(""); setBillDiscount("");
    setPay("cash"); setReceived(""); setCard(""); setCredit(""); setError("");
    searchRef.current?.focus();
  }

  function hold() {
    if (!lines.length) return;
    const h = heldBill({ label: customer?.name || patient, lines, customerId, doctor, patient, billDiscount });
    saveHeld([h, ...held].slice(0, 10));
    reset();
  }
  function resume(h: Held) {
    if (lines.length) hold();
    // refresh stock and prices from the current list
    const byId = new Map(items.map((i) => [i.item_id, i]));
    setLines(h.lines.flatMap((l) => (byId.get(l.item.item_id) ? [{ ...l, item: byId.get(l.item.item_id)! }] : [])));
    setCustomerId(h.customerId); setDoctor(h.doctor); setPatient(h.patient); setBillDiscount(h.billDiscount);
    saveHeld(held.filter((x) => x.id !== h.id));
  }

  function checkout() {
    if (problems.length || pending) return;
    setError("");
    start(async () => {
      const r = await createSale({
        lines: lines.map((l) => ({
          item_id: l.item.item_id, qty: baseQty(l), discount_pct: l.discountPct,
          ...(l.unitPrice != null ? { unit_price: l.unitPrice } : {}),
        })),
        customer_id: customerId || undefined,
        bill_discount: n(billDiscount),
        paid_card: paidCard,
        paid_credit: paidCredit,
        cash_received: recv ?? undefined,
        doctor, patient,
      });
      if (!r.ok) { setError(r.error); return; }
      setDone(r.data);
      reset();
    });
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "F2") { e.preventDefault(); searchRef.current?.focus(); }
      if (e.key === "F9") { e.preventDefault(); checkout(); }
      if (e.key === "F8") { e.preventDefault(); hold(); }
      if (e.key === "Escape" && done) setDone(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  async function saveCustomer() {
    if (!newCust) return;
    const r = await addCustomer(newCust.name, newCust.phone);
    if (!r.ok) { setError(r.error); return; }
    setCustomers((c) => [...c, { id: r.data.id, name: r.data.name, phone: newCust.phone || null, credit_limit: 0, balance: 0 }].sort((a, b) => a.name.localeCompare(b.name)));
    setCustomerId(r.data.id);
    setNewCust(null);
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_440px]">
      {/* Left: search and cart */}
      <div className="min-w-0 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-[32px] font-semibold leading-tight tracking-[-0.02em]">New bill</h1>
            <p className="mt-1 text-[15px] text-muted">Search by name, generic or rack, or scan the barcode. The batch that expires first is sold first.</p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs text-muted">
            <kbd className="rounded-md border border-line px-2 py-1">F2 search</kbd>
            <kbd className="rounded-md border border-line px-2 py-1">F8 hold</kbd>
            <kbd className="rounded-md border border-line px-2 py-1">F9 pay</kbd>
          </div>
        </div>

        <div className="relative">
          <IconSearch className="pointer-events-none absolute left-5 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" />
          <input
            ref={searchRef}
            autoFocus
            value={q}
            onChange={(e) => { setQ(e.target.value); setActive(0); }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, results.length - 1)); }
              if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
              if (e.key === "Enter" && results[active]) { e.preventDefault(); add(results[active]); }
            }}
            placeholder="Type a medicine or scan a barcode"
            className="h-14 w-full rounded-2xl border border-line bg-card pl-14 pr-4 text-[17px] outline-none transition placeholder:text-muted/60 focus:border-ink/40 focus:ring-4 focus:ring-ink/5"
          />
          {results.length > 0 && (
            <ul className="absolute z-20 mt-2 w-full overflow-hidden rounded-2xl border border-line bg-card shadow-[0_12px_40px_rgb(0_0_0/0.08)]">
              {results.map((i, idx) => (
                <li key={i.item_id}>
                  <button
                    onMouseEnter={() => setActive(idx)}
                    onClick={() => add(i)}
                    className={`flex w-full items-center gap-4 px-5 py-3 text-left ${idx === active ? "bg-paper" : ""}`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 font-medium">
                        {label(i)}
                        {i.controlled ? <Tag tone="red">Controlled</Tag> : i.rx_required ? <Tag tone="maroon">Rx</Tag> : null}
                      </div>
                      <div className="truncate text-sm text-muted">
                        {i.generic_name} · {i.pack_label} of {i.units_per_pack} {i.unit}{i.units_per_pack > 1 ? "s" : ""}{i.rack ? ` · Rack ${i.rack}` : ""}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="num font-semibold">{money(i.retail_price)}</div>
                      <div className={`num text-xs ${i.on_hand === 0 ? "text-expired" : "text-muted"}`}>{i.on_hand === 0 ? "Out of stock" : `${num(i.on_hand)} in stock`}</div>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {q.trim() && results.length === 0 && (
            <div className="absolute z-20 mt-2 w-full rounded-2xl border border-line bg-card px-5 py-4 text-sm text-muted">No item matches “{q}”.</div>
          )}
        </div>

        <section className="rounded-3xl border border-line bg-card">
          <header className="flex items-center justify-between px-6 pb-3 pt-5">
            <h2 className="text-lg font-semibold tracking-tight">Cart <span className="num text-muted">({lines.length})</span></h2>
            <div className="flex gap-2">
              {held.length > 0 && (
                <details className="relative">
                  <summary className="cursor-pointer list-none rounded-full border border-line px-4 py-2 text-sm font-medium">Held bills ({held.length})</summary>
                  <ul className="absolute right-0 z-20 mt-2 w-72 rounded-2xl border border-line bg-card p-2 shadow-[0_12px_40px_rgb(0_0_0/0.08)]">
                    {held.map((h) => (
                      <li key={h.id} className="flex items-center gap-2 rounded-xl px-3 py-2 hover:bg-paper">
                        <button className="flex-1 text-left text-sm" onClick={() => resume(h)}>
                          <div className="font-medium">{h.label || `${h.lines.length} item bill`}</div>
                          <div className="text-xs text-muted">{new Date(h.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} · {h.lines.length} lines</div>
                        </button>
                        <button className="text-xs text-muted hover:text-expired" onClick={() => saveHeld(held.filter((x) => x.id !== h.id))}>Remove</button>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
              <button className="rounded-full border border-line px-4 py-2 text-sm font-medium disabled:opacity-40" disabled={!lines.length} onClick={hold}>Hold</button>
              <button className="rounded-full px-4 py-2 text-sm text-muted hover:text-expired disabled:opacity-40" disabled={!lines.length} onClick={reset}>Clear</button>
            </div>
          </header>

          {lines.length === 0 ? (
            <div className="px-6 pb-14 pt-8 text-center text-sm text-muted">Search above to add the first item.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px]">
                <thead>
                  <tr className="border-y border-line bg-paper/50 text-left text-xs font-medium text-muted">
                    <th className="px-6 py-2.5">Item</th>
                    <th className="px-3 py-2.5">Sell as</th>
                    <th className="px-3 py-2.5">Qty</th>
                    <th className="px-3 py-2.5">Disc %</th>
                    <th className="px-3 py-2.5 text-right">Amount</th>
                    <th className="w-10" />
                  </tr>
                </thead>
                <tbody>
                  {lines.map((l) => {
                    const i = l.item as PosItem;
                    const units = sellUnits(i);
                    const over = unitsInCart(lines, i.item_id) > i.on_hand;
                    return (
                      <tr key={l.key} className="border-b border-line last:border-0">
                        <td className="px-6 py-3">
                          <div className="font-medium">{label(i)}</div>
                          <div className={`num text-xs ${over ? "text-expired" : "text-muted"}`}>
                            {money(listUnitPrice(i) * unitsPer(l.sellUnit, i))} / {unitName(l.sellUnit, i).toLowerCase()} · {num(baseQty(l))} {i.unit}{baseQty(l) > 1 ? "s" : ""}{over ? ` · only ${i.on_hand} in stock` : ""}
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          {units.length > 1 ? (
                            <div className="inline-flex rounded-full border border-line p-0.5">
                              {units.map((u) => (
                                <button key={u} onClick={() => update(l.key, { sellUnit: u })}
                                  className={`rounded-full px-3 py-1 text-xs ${l.sellUnit === u ? "bg-ink font-medium text-white" : "text-muted hover:text-ink"}`}>
                                  {unitName(u, i)}
                                </button>
                              ))}
                            </div>
                          ) : <span className="text-sm text-muted">{unitName("pack", i)}</span>}
                        </td>
                        <td className="px-3 py-3">
                          <div className="inline-flex items-center rounded-full border border-line">
                            <button className="h-9 w-9 text-lg text-muted hover:text-ink" onClick={() => l.qty > 1 ? update(l.key, { qty: l.qty - 1 }) : remove(l.key)} aria-label="Less">−</button>
                            <input className="num w-12 bg-transparent text-center outline-none" inputMode="numeric" value={l.qty}
                              onChange={(e) => update(l.key, { qty: Math.max(0, Math.floor(Number(e.target.value.replace(/\D/g, "")) || 0)) })} />
                            <button className="h-9 w-9 text-lg text-muted hover:text-ink" onClick={() => update(l.key, { qty: l.qty + 1 })} aria-label="More">+</button>
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <input className={`num h-9 w-16 rounded-lg border px-2 text-center outline-none ${l.discountPct > lim.maxLineDiscount ? "border-expired text-expired" : "border-line"}`}
                            inputMode="decimal" value={l.discountPct || ""} placeholder="0"
                            onChange={(e) => update(l.key, { discountPct: Math.min(100, Number(e.target.value.replace(/[^\d.]/g, "")) || 0) })} />
                        </td>
                        <td className="num px-3 py-3 text-right font-semibold">{money(lineTotal(l))}</td>
                        <td className="pr-4"><button onClick={() => remove(l.key)} className="text-muted hover:text-expired" aria-label={`Remove ${i.name}`}>×</button></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Right: customer, payment */}
      <aside className="space-y-5 xl:sticky xl:top-6 xl:self-start">
        {done && (
          <div className="glow rounded-3xl p-6 text-white">
            <div className="text-sm text-white/70">Bill #{done.bill_no} saved</div>
            <div className="num mt-1 text-4xl font-light tracking-tight">{money(done.total)}</div>
            {done.change > 0 && <div className="num mt-2 text-lg">Give change: <b>{money(done.change)}</b></div>}
            <div className="mt-5 flex gap-2">
              <a href={`/receipt/${done.id}`} target="_blank" className="inline-flex h-10 items-center gap-2 rounded-full bg-white px-4 text-sm font-medium text-ink"><IconPrint className="h-4 w-4" /> Print receipt</a>
              <Link href={`/sales/${done.id}`} className="inline-flex h-10 items-center rounded-full border border-white/30 px-4 text-sm">View bill</Link>
              <button onClick={() => setDone(null)} className="ml-auto text-sm text-white/70 hover:text-white">Close</button>
            </div>
          </div>
        )}

        <section className="rounded-3xl border border-line bg-card p-6">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Customer</span>
            <button className="inline-flex items-center gap-1 text-sm text-maroon" onClick={() => setNewCust(newCust ? null : { name: "", phone: "" })}>
              <IconPlus className="h-3.5 w-3.5" /> New
            </button>
          </div>
          <select className={`${input} mt-2`} value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
            <option value="">Walk-in customer</option>
            {customers.map((c) => <option key={c.id} value={c.id}>{c.name}{c.balance > 0 ? ` (owes ${money(c.balance)})` : ""}</option>)}
          </select>
          {newCust && (
            <div className="mt-3 grid grid-cols-[1fr_1fr_auto] gap-2">
              <input className={input} placeholder="Name" value={newCust.name} onChange={(e) => setNewCust({ ...newCust, name: e.target.value })} />
              <input className={input} placeholder="Phone" value={newCust.phone} onChange={(e) => setNewCust({ ...newCust, phone: e.target.value })} />
              <button className={btn.primary} onClick={saveCustomer}>Add</button>
            </div>
          )}
          {customer && <p className="num mt-2 text-xs text-muted">Credit limit {money(customer.credit_limit)} · owes {money(customer.balance)}</p>}

          {needsRx && (
            <div className="mt-4 rounded-2xl bg-maroon-soft p-4">
              <div className="text-sm font-medium text-maroon">Prescription details</div>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <input className={input} placeholder="Doctor name" value={doctor} onChange={(e) => setDoctor(e.target.value)} />
                <input className={input} placeholder="Patient name" value={patient} onChange={(e) => setPatient(e.target.value)} />
              </div>
            </div>
          )}
        </section>

        <section className="rounded-3xl border border-line bg-card p-6">
          <dl className="num space-y-2 text-[15px]">
            <Row k="Subtotal" v={money(t.subtotal)} />
            <div className="flex items-center justify-between">
              <dt className="text-muted">Bill discount <span className="text-xs">(Rs{lim.maxBillDiscountPct < 100 ? `, max ${lim.maxBillDiscountPct}%` : ""})</span></dt>
              <input className="h-9 w-24 rounded-lg border border-line px-2 text-right outline-none" inputMode="decimal" placeholder="0"
                value={billDiscount} onChange={(e) => setBillDiscount(e.target.value.replace(/[^\d.]/g, ""))} />
            </div>
            {t.tax > 0 && <Row k="Tax" v={money(t.tax)} />}
          </dl>
          <div className="mt-4 flex items-end justify-between border-t border-line pt-4">
            <span className="text-muted">Total</span>
            <span className="num text-4xl font-light tracking-tight">{money(t.total)}</span>
          </div>

          <div className="mt-5 grid grid-cols-4 gap-1 rounded-full border border-line p-1">
            {(["cash", "card", "credit", "split"] as Pay[]).map((m) => (
              <button key={m} onClick={() => setPay(m)} className={`rounded-full py-2 text-sm capitalize ${pay === m ? "bg-ink font-medium text-white" : "text-muted hover:text-ink"}`}>
                {m === "credit" ? "Udhaar" : m}
              </button>
            ))}
          </div>

          <div className="mt-4 space-y-3">
            {pay === "split" && (
              <div className="grid grid-cols-2 gap-2">
                <MoneyInput label="Card" value={card} onChange={setCard} />
                <MoneyInput label="Udhaar" value={credit} onChange={setCredit} />
              </div>
            )}
            {(pay === "cash" || pay === "split") && (
              <>
                <MoneyInput label={`Cash received${pay === "split" ? ` (due ${money(Math.max(cashDue, 0))})` : ""}`} value={received} onChange={setReceived} />
                <div className="flex flex-wrap gap-1.5">
                  {[...new Set([cashDue, Math.ceil(cashDue / 100) * 100, Math.ceil(cashDue / 500) * 500, Math.ceil(cashDue / 1000) * 1000])]
                    .filter((v) => v > 0).slice(0, 4).map((v) => (
                      <button key={v} onClick={() => setReceived(String(v))} className="num rounded-full border border-line px-3 py-1 text-sm hover:border-ink/30">{money(v)}</button>
                    ))}
                </div>
                {recv != null && p.change >= 0 && <div className="num flex justify-between rounded-xl bg-leaf-soft px-4 py-2.5 font-medium text-leaf"><span>Change</span><span>{money(p.change)}</span></div>}
              </>
            )}
          </div>

          {lines.length > 0 && problems.length > 0 && (
            <ul className="mt-4 space-y-1 text-sm text-expired">{problems.map((x) => <li key={x}>• {x}</li>)}</ul>
          )}
          {error && <div className="mt-4"><Notice tone="error">{error}</Notice></div>}

          <button onClick={checkout} disabled={pending || problems.length > 0} className={`${btn.primary} mt-5 h-14 w-full text-base`}>
            {pending ? "Saving bill…" : <>Pay {money(t.total)} <span className="text-xs text-white/60">F9</span></>}
          </button>
        </section>
      </aside>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return <div className="flex justify-between"><dt className="text-muted">{k}</dt><dd>{v}</dd></div>;
}

function MoneyInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-medium text-muted">{label}</span>
      <input className={`${input} num`} inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value.replace(/[^\d.]/g, ""))} placeholder="0" />
    </label>
  );
}

function Tag({ children, tone }: { children: React.ReactNode; tone: "red" | "maroon" }) {
  return <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${tone === "red" ? "bg-expired-soft text-expired" : "bg-maroon-soft text-maroon"}`}>{children}</span>;
}
