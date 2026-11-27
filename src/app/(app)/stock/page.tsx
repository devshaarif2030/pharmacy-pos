import Link from "next/link";
import { ExpiryChip, LowChip } from "@/components/Status";
import { IconPlus, IconSearch } from "@/components/icons";
import { ButtonLink, Card, Empty, input, PageHeader, td, th } from "@/components/ui";
import { getItems, getMe } from "@/lib/data";
import { date, itemLabel, money, num } from "@/lib/format";
import { daysOfCover, expiryBucket, needsReorder, todayISO } from "@/lib/stock/engine";

export const metadata = { title: "Stock" };

type SP = Promise<{ q?: string; cat?: string; show?: string }>;

export default async function StockPage({ searchParams }: { searchParams: SP }) {
  const { q = "", cat = "", show = "" } = await searchParams;
  const [{ profile }, items] = await Promise.all([getMe(), getItems()]);
  const today = todayISO();
  const cats = [...new Set(items.map((i) => i.category))].sort();
  const needle = q.trim().toLowerCase();

  const rows = items.filter((i) => {
    if (cat && i.category !== cat) return false;
    if (needle && !`${i.name} ${i.generic_name ?? ""} ${i.strength ?? ""}`.toLowerCase().includes(needle)) return false;
    if (show === "reorder" && !needsReorder(i)) return false;
    if (show === "expiring" && !(i.next_expiry && expiryBucket(i.next_expiry, today) !== "ok") && i.expired_qty === 0) return false;
    return true;
  });

  const tabs = [
    { v: "", label: "All" },
    { v: "reorder", label: "Needs reorder" },
    { v: "expiring", label: "Expiring / expired" },
  ];
  const qs = (o: Record<string, string>) => {
    const p = new URLSearchParams({ q, cat, show, ...o });
    [...p.entries()].forEach(([k, v]) => !v && p.delete(k));
    const s = p.toString();
    return s ? `/stock?${s}` : "/stock";
  };

  return (
    <>
      <PageHeader
        title="Stock"
        sub={`${num(items.length)} items. On hand counts only batches that have not expired.`}
        actions={profile.role === "admin" ? <ButtonLink href="/stock/new" variant="primary"><IconPlus className="h-4 w-4" /> Add item</ButtonLink> : undefined}
      />

      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-3">
          <div className="flex gap-1 rounded-lg bg-paper p-1">
            {tabs.map((t) => (
              <Link key={t.v} href={qs({ show: t.v })} className={`rounded-md px-3 py-1.5 text-xs font-medium ${show === t.v ? "bg-card text-ink shadow-sm" : "text-muted hover:text-ink"}`}>{t.label}</Link>
            ))}
          </div>
          <form className="flex w-full flex-wrap gap-2 xl:ml-auto xl:w-auto" action="/stock">
            <input type="hidden" name="show" value={show} />
            <div className="relative min-w-48 flex-1">
              <IconSearch className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted" />
              <input name="q" defaultValue={q} placeholder="Search name or generic" className={`${input} pl-8`} />
            </div>
            <select name="cat" defaultValue={cat} className={`${input} w-auto`}>
              <option value="">All categories</option>
              {cats.map((c) => <option key={c}>{c}</option>)}
            </select>
            <button className="rounded-lg border border-line px-3 text-sm hover:bg-paper">Filter</button>
          </form>
        </div>

        {rows.length === 0 ? (
          <Empty>No items match.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px]">
              <thead>
                <tr className="border-b border-line">
                  <th className={th}>Item</th><th className={th}>Category</th><th className={`${th} text-right`}>On hand</th>
                  <th className={`${th} text-right`}>Reorder at</th><th className={`${th} text-right`}>Cover</th><th className={th}>Next expiry</th><th className={`${th} text-right`}>Value</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((i) => {
                  const cover = daysOfCover(i.on_hand, i.used_30d);
                  return (
                    <tr key={i.id} className="border-b border-line/70 last:border-0 hover:bg-paper/60">
                      <td className={td}>
                        <Link href={`/stock/${i.id}`} className="font-medium hover:underline">{itemLabel(i)}</Link>
                        <div className="text-xs capitalize text-muted">{i.form}{i.generic_name && i.generic_name !== i.name ? ` · ${i.generic_name}` : ""}</div>
                      </td>
                      <td className={`${td} text-muted`}>{i.category}</td>
                      <td className={`${td} text-right`}>
                        <div className="num font-semibold">{num(i.on_hand)}</div>
                        <div className="text-xs text-muted">{i.unit}s</div>
                      </td>
                      <td className={`${td} num text-right text-muted`}>{num(i.reorder_point)}</td>
                      <td className={`${td} num text-right text-muted`}>{cover === null ? "-" : `${cover} d`}</td>
                      <td className={td}>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {i.expired_qty > 0 && <span className="num inline-flex items-center gap-1.5 rounded-full bg-expired-soft px-2 py-0.5 text-xs font-medium text-expired"><span className="h-1.5 w-1.5 rounded-full bg-expired" />{i.expired_qty} expired</span>}
                          {i.next_expiry ? <ExpiryChip expiry={i.next_expiry} today={today} /> : <span className="text-xs text-muted">No stock</span>}
                          {needsReorder(i) && <LowChip />}
                        </div>
                        {i.next_expiry && <div className="num mt-0.5 text-xs text-muted">{date(i.next_expiry)}</div>}
                      </td>
                      <td className={`${td} num text-right`}>{money(i.stock_value)}</td>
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
