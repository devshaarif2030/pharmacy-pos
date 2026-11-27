// Pure stock logic. The database functions are the source of truth for posting stock;
// this mirrors the same rules for previews (which batch to pick) and reports.

export type BatchLike = {
  id: string;
  batch_no: string;
  expiry_date: string; // YYYY-MM-DD
  qty_remaining: number;
  received_at?: string;
};

export type ExpiryBucket = "expired" | "30" | "60" | "90" | "ok";

const DAY = 86_400_000;

/** Today as YYYY-MM-DD in UTC (matches Postgres current_date on Supabase). */
export function todayISO(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function daysUntil(dateISO: string, today: string = todayISO()): number {
  return Math.round((Date.parse(dateISO) - Date.parse(today)) / DAY);
}

/** A batch is unusable on its expiry date (same rule as the database: expiry_date > current_date). */
export function expiryBucket(expiryISO: string, today: string = todayISO()): ExpiryBucket {
  const d = daysUntil(expiryISO, today);
  if (d <= 0) return "expired";
  if (d <= 30) return "30";
  if (d <= 60) return "60";
  if (d <= 90) return "90";
  return "ok";
}

export type FefoPick = { batch_id: string; batch_no: string; expiry_date: string; qty: number };
export type FefoPlan = { picks: FefoPick[]; available: number; shortBy: number };

/** First expiry, first out. Skips expired and empty batches. */
export function planFefo(batches: BatchLike[], qty: number, today: string = todayISO()): FefoPlan {
  if (!Number.isInteger(qty) || qty <= 0) throw new Error("Quantity must be a whole number above 0");
  const usable = batches
    .filter((b) => b.qty_remaining > 0 && daysUntil(b.expiry_date, today) > 0)
    .sort(
      (a, b) =>
        a.expiry_date.localeCompare(b.expiry_date) || (a.received_at ?? "").localeCompare(b.received_at ?? ""),
    );
  const available = usable.reduce((s, b) => s + b.qty_remaining, 0);
  const picks: FefoPick[] = [];
  let left = qty;
  for (const b of usable) {
    if (left === 0) break;
    const take = Math.min(left, b.qty_remaining);
    picks.push({ batch_id: b.id, batch_no: b.batch_no, expiry_date: b.expiry_date, qty: take });
    left -= take;
  }
  return { picks, available, shortBy: left };
}

export type ReorderInput = {
  on_hand: number;
  reorder_point: number;
  reorder_qty: number;
  used_30d: number;
  lead_time_days: number;
};

/** Safety cover after the order lands, in days. */
export const COVER_DAYS = 14;

export function needsReorder(i: Pick<ReorderInput, "on_hand" | "reorder_point">): boolean {
  return i.on_hand <= i.reorder_point;
}

/**
 * Suggested order quantity: enough to cover lead time + 14 days at the last 30 days' usage,
 * never less than the item's standard reorder quantity. 0 if no reorder is needed.
 */
export function suggestedOrderQty(i: ReorderInput): number {
  if (!needsReorder(i)) return 0;
  const avgDaily = Math.max(0, i.used_30d) / 30;
  const byUsage = Math.ceil(avgDaily * (i.lead_time_days + COVER_DAYS)) - i.on_hand;
  return Math.max(i.reorder_qty, byUsage, 0);
}

/** Days of stock left at the last 30 days' usage. null when nothing was used. */
export function daysOfCover(on_hand: number, used_30d: number): number | null {
  if (used_30d <= 0) return null;
  return Math.floor(on_hand / (used_30d / 30));
}
