import Link from "next/link";
import { getBatchesByIds, getItems, getProfilesMap } from "@/lib/data";
import { dateTime, itemLabel, num } from "@/lib/format";
import type { Movement } from "@/lib/types";
import { Pill } from "./Status";
import { Empty, td, th } from "./ui";

const reasonLabel: Record<string, string> = {
  received: "Received", dispensed: "Dispensed", sold: "Sold", sale_return: "Customer return", purchase_return: "Returned to supplier", damaged: "Damaged", expired: "Expired write-off",
  count: "Count correction", returned: "Returned", other: "Other",
};
const typeLabel = { in: "In", out: "Out", adjust: "Adjust" } as const;

export async function MovementList({ rows, showItem = true, compact = false }: { rows: Movement[]; showItem?: boolean; compact?: boolean }) {
  if (rows.length === 0) return <Empty>No activity yet.</Empty>;
  const [items, people, batches] = await Promise.all([getItems(), getProfilesMap(), getBatchesByIds([...new Set(rows.map((r) => r.batch_id))])]);
  const byId = new Map(items.map((i) => [i.id, i]));

  if (compact)
    return (
      <ul className="px-3 pb-3">
        {rows.map((m) => {
          const it = byId.get(m.item_id);
          return (
            <li key={m.id} className="flex items-center gap-4 rounded-2xl px-4 py-3 hover:bg-paper">
              <Pill tone={m.type}>{typeLabel[m.type]}</Pill>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[15px] font-medium">{it ? itemLabel(it) : "Item"}</div>
                <div className="truncate text-xs text-muted">{reasonLabel[m.reason] ?? m.reason} · {dateTime(m.created_at)}</div>
              </div>
              <div className={`num text-[15px] font-medium ${m.qty > 0 ? "text-leaf" : ""}`}>{m.qty > 0 ? "+" : "−"}{num(Math.abs(m.qty))}</div>
            </li>
          );
        })}
      </ul>
    );

  return (
    <div className="overflow-x-auto pb-2">
      <table className="w-full min-w-[720px]">
        <thead>
          <tr className="border-y border-line bg-paper/50">
            <th className={th}>When</th><th className={th}>Type</th>{showItem && <th className={th}>Item</th>}<th className={th}>Batch</th>
            <th className={`${th} text-right`}>Qty</th><th className={`${th} text-right`}>Left</th><th className={th}>By</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((m) => {
            const it = byId.get(m.item_id);
            return (
              <tr key={m.id} className="border-b border-line last:border-0">
                <td className={`${td} num whitespace-nowrap text-sm text-muted`}>{dateTime(m.created_at)}</td>
                <td className={td}>
                  <Pill tone={m.type}>{typeLabel[m.type]}</Pill>
                  <div className="mt-1 text-xs text-muted">{reasonLabel[m.reason] ?? m.reason}{m.note ? ` · ${m.note}` : ""}</div>
                </td>
                {showItem && <td className={td}>{it ? <Link href={`/stock/${it.id}`} className="font-medium hover:underline">{itemLabel(it)}</Link> : "Item"}</td>}
                <td className={`${td} mono text-xs text-muted`}>{batches.get(m.batch_id)?.batch_no ?? "-"}</td>
                <td className={`${td} num text-right font-medium ${m.qty > 0 ? "text-leaf" : ""}`}>{m.qty > 0 ? "+" : "−"}{num(Math.abs(m.qty))}</td>
                <td className={`${td} num text-right text-muted`}>{num(m.qty_after)}</td>
                <td className={`${td} text-sm text-muted`}>{(m.user_id && people.get(m.user_id)?.full_name?.replace(" (DEMO)", "")) || "-"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
