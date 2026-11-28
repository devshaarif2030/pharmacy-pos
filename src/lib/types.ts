export type Role = "owner" | "pharmacist" | "cashier" | "storekeeper";

export const ROLE_LABEL: Record<Role, string> = {
  owner: "Owner", pharmacist: "Pharmacist", cashier: "Cashier", storekeeper: "Store keeper",
};

/** What each role may do. The database enforces the same rules. */
export const can = {
  sell: (r: Role) => r === "owner" || r === "pharmacist" || r === "cashier",
  stock: (r: Role) => r === "owner" || r === "pharmacist" || r === "storekeeper",
  editItems: (r: Role) => r === "owner",
  priceOverride: (r: Role) => r === "owner" || r === "pharmacist",
  controlled: (r: Role) => r === "owner" || r === "pharmacist",
  oldReturns: (r: Role) => r === "owner" || r === "pharmacist",
};

export type Profile = { id: string; full_name: string; role: Role };

export type Supplier = {
  id: string;
  name: string;
  contact_name: string | null;
  phone: string | null;
  email: string | null;
  lead_time_days: number;
};

export type Item = {
  id: string;
  name: string;
  generic_name: string | null;
  form: string;
  strength: string | null;
  unit: string;
  category: string;
  reorder_point: number;
  reorder_qty: number;
  preferred_supplier_id: string | null;
  active: boolean;
  barcode: string | null;
  pack_label: string;
  units_per_pack: number;
  strip_size: number | null;
  retail_price: number;
  tax_rate: number;
  rx_required: boolean;
  controlled: boolean;
  rack: string | null;
};

export type Customer = { id: string; name: string; phone: string | null; credit_limit: number };

export type Shift = {
  id: string; user_id: string; opened_at: string; opening_cash: number;
  closed_at: string | null; expected_cash: number | null; counted_cash: number | null; note: string | null;
};

export type Sale = {
  id: string; bill_no: number; created_at: string; user_id: string; shift_id: string; customer_id: string | null;
  subtotal: number; bill_discount: number; tax: number; total: number;
  paid_cash: number; paid_card: number; paid_credit: number; cash_received: number | null;
  doctor_name: string | null; patient_name: string | null; note: string | null;
};

export type SaleLine = {
  id: number; sale_id: string; item_id: string; batch_id: string; qty: number;
  unit_price: number; discount_pct: number; line_total: number; unit_cost: number;
};

export type ItemStock = {
  item_id: string;
  on_hand: number;
  expired_qty: number;
  stock_value: number;
  next_expiry: string | null;
  used_30d: number;
};

export type Batch = {
  id: string;
  item_id: string;
  batch_no: string;
  expiry_date: string;
  qty_received: number;
  qty_remaining: number;
  unit_cost: number;
  supplier_id: string | null;
  received_at: string;
};

export type Movement = {
  id: number;
  ref: string;
  type: "in" | "out" | "adjust";
  item_id: string;
  batch_id: string;
  qty: number;
  qty_after: number;
  reason: string;
  note: string | null;
  user_id: string | null;
  created_at: string;
};

export const FORMS = [
  "tablet", "capsule", "syrup", "suspension", "injection", "drops", "cream", "inhaler", "sachet", "consumable",
] as const;

export const ADJUST_REASONS = [
  { value: "damaged", label: "Damaged" },
  { value: "expired", label: "Expired write-off" },
  { value: "returned", label: "Returned to supplier" },
  { value: "count", label: "Stock count correction" },
  { value: "other", label: "Other (note required)" },
] as const;
