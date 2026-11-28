import { redirect } from "next/navigation";
import { OpenShiftCard } from "@/components/pos/ShiftForms";
import { PosScreen, type PosItem } from "@/components/pos/PosScreen";
import { getCustomers, getItems, getMe, getOpenShift } from "@/lib/data";
import { can } from "@/lib/types";

export const metadata = { title: "POS" };

export default async function PosPage() {
  const { profile } = await getMe();
  if (!can.sell(profile.role)) redirect("/");
  const [shift, items, customers] = await Promise.all([getOpenShift(), getItems(), getCustomers()]);

  if (!shift) {
    return (
      <div className="mx-auto max-w-lg pt-10">
        <OpenShiftCard />
      </div>
    );
  }

  const list: PosItem[] = items.map((i) => ({
    item_id: i.id, name: i.name, strength: i.strength, generic_name: i.generic_name, form: i.form, unit: i.unit,
    barcode: i.barcode, rack: i.rack, pack_label: i.pack_label, retail_price: i.retail_price, units_per_pack: i.units_per_pack,
    strip_size: i.strip_size, tax_rate: i.tax_rate, on_hand: i.on_hand, rx_required: i.rx_required, controlled: i.controlled,
    next_expiry: i.next_expiry,
  }));
  return <PosScreen items={list} customers={customers} role={profile.role} />;
}
