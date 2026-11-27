export type Role = "admin" | "staff";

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
