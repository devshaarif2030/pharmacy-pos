import { describe, expect, it } from "vitest";
import { baseQty, cartProblems, lineTotal, payment, sellUnits, totals, type CartItem, type CartLine } from "./cart";

const panadol: CartItem = { item_id: "p", name: "Paracetamol", retail_price: 60, units_per_pack: 20, strip_size: 10, tax_rate: 0, on_hand: 119, rx_required: false, controlled: false };
const amox: CartItem = { item_id: "a", name: "Amoxicillin", retail_price: 320, units_per_pack: 20, strip_size: 10, tax_rate: 0, on_hand: 40, rx_required: true, controlled: false };
const syrup: CartItem = { item_id: "s", name: "Syrup", retail_price: 180, units_per_pack: 1, strip_size: null, tax_rate: 0, on_hand: 5, rx_required: false, controlled: false };
const line = (item: CartItem, sellUnit: CartLine["sellUnit"], qty: number, discountPct = 0): CartLine => ({ key: item.item_id + sellUnit, item, sellUnit, qty, discountPct });

describe("pos cart", () => {
  it("offers box, strip and loose units only when they make sense", () => {
    expect(sellUnits(panadol)).toEqual(["pack", "strip", "unit"]);
    expect(sellUnits(syrup)).toEqual(["pack"]);
    expect(sellUnits({ units_per_pack: 6, strip_size: 6 })).toEqual(["pack", "unit"]);
  });

  it("prices a strip and loose tablets from the box price", () => {
    expect(baseQty(line(panadol, "strip", 2))).toBe(20);
    expect(lineTotal(line(panadol, "strip", 1))).toBe(30);
    expect(lineTotal(line(panadol, "unit", 3))).toBe(9);
  });

  it("applies line and bill discount, rounds the total to whole rupees", () => {
    const t = totals([line(amox, "pack", 1, 5), line(panadol, "unit", 5)], 10.5);
    expect(t.subtotal).toBe(304 + 15);
    expect(t.total).toBe(Math.round(319 - 10.5));
  });

  it("works out cash due and change", () => {
    expect(payment(500, 200, 0, 1000)).toEqual({ cash: 300, change: 700, ok: true });
    expect(payment(500, 0, 0, 400).ok).toBe(false);
    expect(payment(500, 600, 0, null).ok).toBe(false);
  });

  it("stops a cashier going over limits or selling Rx without names", () => {
    const lines = [line(amox, "pack", 1, 10)];
    const p = cartProblems(lines, 0, "cashier", { doctor: "", patient: "" });
    expect(p).toContain("Discount on Amoxicillin is above your 5% limit");
    expect(p).toContain("Prescription item: enter doctor and patient name");
    expect(cartProblems(lines, 0, "owner", { doctor: "Dr A", patient: "B" })).toEqual([]);
  });

  it("counts the same item across lines against stock", () => {
    const p = cartProblems([line(syrup, "pack", 3), { ...line(syrup, "pack", 3), key: "x" }], 0, "owner", { doctor: "", patient: "" });
    expect(p).toContain("Only 5 of Syrup in stock");
  });
});

import { doctorLabel, storeDay, storeDayRange } from "../format";
describe("store time", () => {
  it("uses Pakistan time for the day of a bill", () => {
    expect(storeDay("2026-11-28T20:30:00Z")).toBe("2026-11-29");
    expect(storeDayRange("2026-11-28")).toEqual({ start: "2026-11-27T19:00:00.000Z", end: "2026-11-28T19:00:00.000Z" });
  });
  it("does not repeat Dr", () => {
    expect(doctorLabel("Dr. Ali")).toBe("Dr. Ali");
    expect(doctorLabel("Ali")).toBe("Dr Ali");
  });
});
