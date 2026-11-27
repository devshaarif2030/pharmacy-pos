import Link from "next/link";
import { getBatchesByIds, getItems, getProfilesMap } from "@/lib/data";
import { dateTime, itemLabel, num } from "@/lib/format";
import type { Movement } from "@/lib/types";
import { Pill } from "./Status";
import { Empty, td, th } from "./ui";

const reasonLabel: Record<string, string> = {
  received: "Received", dispensed: "Dispensed", damaged: "Damaged", expired: "Expired write-off",
  count: "Count correction", returned: "Returned", other: "Other",
};

export async function MovementList({ rows, showItem = true }: { rows: Movement[]; showItem?: boolean }) {
  if (rows.length === 0) return <Empty>No activity yet.</Empty>;
  const [items, people, batches] = await Promise.all([getItems(), getProfilesMap(), getBatchesByIds([...new Set(rows.map((r) => r.batch_id))])]);
  const byId = new Map(items.map((i) => [i.id, i]));
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px]">
        <thead>
          <tr className="border-b border-line">
            <th className={th}>When</th><th className={th}>Type</th>{showItem && <th className={th}>Item</th>}<th className={th}>Batch</th>
            <th className={`${th} text-right`}>Qty</th><th className={`${th} text-right`}>Left</th><th className={th}>By</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((m) => {
            const it = byId.get(m.item_id);
            return (
              <tr key={m.id} className="border-b border-line/70 last:border-0">
                <td className={`${td} num whitespace-nowrap text-xs text-muted`}>{dateTime(m.created_at)}</td>
                <td className={td}>
                  <Pill tone={m.type}>{m.type === "in" ? "In" : m.type === "out" ? "Out" : "Adjust"}</Pill>
                  <div className="mt-0.5 text-xs text-muted">{reasonLabel[m.reason] ?? m.reason}{m.note ? ` · ${m.note}` : ""}</div>
                </td>
                {showItem && <td className={td}>{it ? <Link href={`/stock/${it.id}`} className="hover:underline">{itemLabel(it)}</Link> : "Item"}</td>}
                <td className={`${td} num text-xs`}>{batches.get(m.batch_id)?.batch_no ?? "-"}</td>
                <td className={`${td} num text-right font-medium ${m.qty > 0 ? "text-leaf" : "text-ink"}`}>{m.qty > 0 ? "+" : "−"}{num(Math.abs(m.qty))}</td>
                <td className={`${td} num text-right text-muted`}>{num(m.qty_after)}</td>
                <td className={`${td} text-xs text-muted`}>{(m.user_id && people.get(m.user_id)?.full_name) || "-"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
