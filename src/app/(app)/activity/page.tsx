import Link from "next/link";
import { MovementList } from "@/components/MovementList";
import { Card, PageHeader } from "@/components/ui";
import { getMovements } from "@/lib/data";
import { num } from "@/lib/format";

export const metadata = { title: "Activity log" };
const PAGE = 50;

export default async function ActivityPage({ searchParams }: { searchParams: Promise<{ type?: string; page?: string }> }) {
  const { type = "", page = "1" } = await searchParams;
  const p = Math.max(1, Number(page) || 1);
  const t = ["in", "out", "adjust"].includes(type) ? type : "";
  const { rows, count } = await getMovements({ type: t || undefined, limit: PAGE, offset: (p - 1) * PAGE });
  const pages = Math.max(1, Math.ceil(count / PAGE));
  const href = (o: { type?: string; page?: number }) => {
    const sp = new URLSearchParams();
    const ty = o.type ?? t; if (ty) sp.set("type", ty);
    const pg = o.page ?? 1; if (pg > 1) sp.set("page", String(pg));
    return `/activity${sp.size ? `?${sp}` : ""}`;
  };
  const tabs = [["", "All"], ["in", "Received"], ["out", "Dispensed"], ["adjust", "Adjustments"]];

  return (
    <>
      <PageHeader title="Activity log" sub="Every stock change, who made it and when. Entries are never edited or deleted." />
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3">
          <div className="flex gap-1 rounded-lg bg-paper p-1">
            {tabs.map(([v, l]) => (
              <Link key={v} href={href({ type: v })} className={`rounded-md px-3 py-1.5 text-xs font-medium ${t === v ? "bg-card text-ink shadow-sm" : "text-muted hover:text-ink"}`}>{l}</Link>
            ))}
          </div>
          <span className="num text-xs text-muted">{num(count)} entries</span>
        </div>
        <MovementList rows={rows} />
        {pages > 1 && (
          <div className="flex items-center justify-between border-t border-line px-5 py-3 text-sm">
            {p > 1 ? <Link href={href({ page: p - 1 })} className="text-leaf hover:underline">← Newer</Link> : <span />}
            <span className="num text-xs text-muted">Page {p} of {pages}</span>
            {p < pages ? <Link href={href({ page: p + 1 })} className="text-leaf hover:underline">Older →</Link> : <span />}
          </div>
        )}
      </Card>
    </>
  );
}
