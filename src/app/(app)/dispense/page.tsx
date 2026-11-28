import { DispenseForm } from "@/components/DispenseForm";
import { Card, PageHeader } from "@/components/ui";
import { getActiveBatches, getItems } from "@/lib/data";
import { todayISO } from "@/lib/stock/engine";

export const metadata = { title: "Dispense" };

export default async function DispensePage({ searchParams }: { searchParams: Promise<{ item?: string }> }) {
  const [{ item = "" }, items, batches] = await Promise.all([searchParams, getItems(), getActiveBatches()]);
  return (
    <>
      <PageHeader title="Dispense" sub="The app picks the batch that expires first, so short-dated stock gets used before it is wasted." />
      <Card className="p-7"><DispenseForm items={items} batches={batches} initialItem={item} today={todayISO()} /></Card>
    </>
  );
}
