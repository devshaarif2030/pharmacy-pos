import { describe, expect, it } from "vitest";
import { daysOfCover, expiryBucket, needsReorder, planFefo, suggestedOrderQty } from "./engine";

const today = "2026-11-28";
const b = (id: string, expiry: string, qty: number, received = "2026-10-01") => ({
  id, batch_no: id.toUpperCase(), expiry_date: expiry, qty_remaining: qty, received_at: received,
});

describe("expiryBucket", () => {
  it("treats the expiry day itself as expired", () => {
    expect(expiryBucket("2026-11-28", today)).toBe("expired");
    expect(expiryBucket("2026-11-01", today)).toBe("expired");
  });
  it("buckets by days left", () => {
    expect(expiryBucket("2026-11-29", today)).toBe("30");
    expect(expiryBucket("2026-12-28", today)).toBe("30");
    expect(expiryBucket("2026-12-29", today)).toBe("60");
    expect(expiryBucket("2027-02-26", today)).toBe("90");
    expect(expiryBucket("2027-02-27", today)).toBe("ok");
  });
});

describe("planFefo", () => {
  const batches = [
    b("late", "2027-06-01", 100),
    b("expired", "2026-11-20", 50),
    b("soon", "2026-12-10", 30),
    b("empty", "2026-12-01", 0),
  ];

  it("takes the earliest expiry first and skips expired and empty batches", () => {
    const plan = planFefo(batches, 40, today);
    expect(plan.picks.map((p) => [p.batch_id, p.qty])).toEqual([["soon", 30], ["late", 10]]);
    expect(plan.shortBy).toBe(0);
    expect(plan.available).toBe(130);
  });

  it("reports a shortfall instead of using expired stock", () => {
    const plan = planFefo(batches, 200, today);
    expect(plan.shortBy).toBe(70);
    expect(plan.picks.some((p) => p.batch_id === "expired")).toBe(false);
  });

  it("breaks expiry ties by the older delivery", () => {
    const plan = planFefo([b("new", "2027-01-01", 10, "2026-11-01"), b("old", "2027-01-01", 10, "2026-09-01")], 5, today);
    expect(plan.picks[0].batch_id).toBe("old");
  });

  it("rejects bad quantities", () => {
    expect(() => planFefo(batches, 0, today)).toThrow();
    expect(() => planFefo(batches, 1.5, today)).toThrow();
  });
});

describe("reorder", () => {
  const base = { reorder_point: 100, reorder_qty: 200, lead_time_days: 7 };

  it("only reorders at or below the reorder point", () => {
    expect(needsReorder({ on_hand: 101, reorder_point: 100 })).toBe(false);
    expect(needsReorder({ on_hand: 100, reorder_point: 100 })).toBe(true);
    expect(suggestedOrderQty({ ...base, on_hand: 150, used_30d: 900 })).toBe(0);
  });

  it("uses usage over lead time + 14 days when that beats the standard quantity", () => {
    // 30/day x 21 days = 630, minus 50 on hand = 580
    expect(suggestedOrderQty({ ...base, on_hand: 50, used_30d: 900 })).toBe(580);
  });

  it("never orders less than the standard reorder quantity", () => {
    expect(suggestedOrderQty({ ...base, on_hand: 90, used_30d: 30 })).toBe(200);
  });

  it("days of cover", () => {
    expect(daysOfCover(300, 900)).toBe(10);
    expect(daysOfCover(10, 0)).toBeNull();
  });
});
