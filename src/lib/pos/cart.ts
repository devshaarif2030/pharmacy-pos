// Cart maths for the POS screen. The database (create_sale) is the source of truth
// and uses the same rules, so the bill the cashier sees matches the saved bill.

export type SellUnit = "pack" | "strip" | "unit";

export type CartItem = {
  item_id: string;
  name: string;
  retail_price: number; // per pack
  units_per_pack: number;
  strip_size: number | null;
  tax_rate: number;
  on_hand: number; // base units
  rx_required: boolean;
  controlled: boolean;
};

export type CartLine = {
  key: string;
  item: CartItem;
  sellUnit: SellUnit;
  qty: number; // in sellUnit
  discountPct: number;
  unitPrice?: number; // price per base unit, only when owner/pharmacist overrides it
};

const r2 = (n: number) => Math.round(n * 100) / 100;
const r4 = (n: number) => Math.round(n * 10000) / 10000;

export const listUnitPrice = (i: Pick<CartItem, "retail_price" | "units_per_pack">) => r4(i.retail_price / i.units_per_pack);

export function unitsPer(sellUnit: SellUnit, i: Pick<CartItem, "units_per_pack" | "strip_size">) {
  if (sellUnit === "pack") return i.units_per_pack;
  if (sellUnit === "strip") return i.strip_size ?? 1;
  return 1;
}

/** Which ways an item can be sold: full pack, strip (if packs hold more than one strip), loose unit. */
export function sellUnits(i: Pick<CartItem, "units_per_pack" | "strip_size">): SellUnit[] {
  const out: SellUnit[] = ["pack"];
  if (i.strip_size && i.strip_size < i.units_per_pack) out.push("strip");
  if (i.units_per_pack > 1) out.push("unit");
  return out;
}

export const baseQty = (l: CartLine) => Math.round(l.qty * unitsPer(l.sellUnit, l.item));
export const linePrice = (l: CartLine) => l.unitPrice ?? listUnitPrice(l.item);
export const lineTotal = (l: CartLine) => r2(baseQty(l) * linePrice(l) * (1 - l.discountPct / 100));

export function totals(lines: CartLine[], billDiscount = 0) {
  let subtotal = 0, tax = 0, units = 0;
  for (const l of lines) {
    const t = lineTotal(l);
    subtotal += t;
    tax += r2((t * l.item.tax_rate) / 100);
    units += baseQty(l);
  }
  subtotal = r2(subtotal);
  const discount = Math.min(Math.max(billDiscount, 0), subtotal);
  const total = Math.round(subtotal - discount + tax);
  return { subtotal, tax: r2(tax), discount: r2(discount), total, units };
}

/** Cash is whatever is left after card and credit, like the database does. */
export function payment(total: number, card: number, credit: number, received: number | null) {
  const cash = total - card - credit;
  const change = received == null ? 0 : r2(received - cash);
  return { cash, change, ok: cash >= 0 && (received == null || received >= cash) };
}

/** Units of an item already in the cart, so the same item twice cannot oversell. */
export function unitsInCart(lines: CartLine[], itemId: string, exceptKey?: string) {
  return lines.filter((l) => l.item.item_id === itemId && l.key !== exceptKey).reduce((s, l) => s + baseQty(l), 0);
}

export type Limits = { maxLineDiscount: number; maxBillDiscountPct: number; priceOverride: boolean };
export const limitsFor = (role: string): Limits =>
  role === "cashier"
    ? { maxLineDiscount: 5, maxBillDiscountPct: 5, priceOverride: false }
    : { maxLineDiscount: 100, maxBillDiscountPct: 100, priceOverride: true };

/** Problems to fix before the bill can be saved. Empty list means ready. */
export function cartProblems(lines: CartLine[], billDiscount: number, role: string, rx: { doctor: string; patient: string }) {
  const out: string[] = [];
  const lim = limitsFor(role);
  if (lines.length === 0) out.push("Cart is empty");
  for (const l of lines) {
    if (!(l.qty > 0) || baseQty(l) !== l.qty * unitsPer(l.sellUnit, l.item)) out.push(`Check the quantity of ${l.item.name}`);
    if (unitsInCart(lines, l.item.item_id) > l.item.on_hand) out.push(`Only ${l.item.on_hand} of ${l.item.name} in stock`);
    if (l.discountPct > lim.maxLineDiscount) out.push(`Discount on ${l.item.name} is above your ${lim.maxLineDiscount}% limit`);
    if (l.item.controlled && !lim.priceOverride) out.push(`${l.item.name} is controlled. The pharmacist must sell it`);
  }
  const t = totals(lines, billDiscount);
  if (billDiscount > r2(t.subtotal * (lim.maxBillDiscountPct / 100))) out.push(`Bill discount is above your ${lim.maxBillDiscountPct}% limit`);
  if (lines.some((l) => l.item.rx_required || l.item.controlled) && (!rx.doctor.trim() || !rx.patient.trim()))
    out.push("Prescription item: enter doctor and patient name");
  return [...new Set(out)];
}
