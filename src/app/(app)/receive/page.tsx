import { redirect } from "next/navigation";
import { can } from "@/lib/types";
import { ReceiveForm } from "@/components/ReceiveForm";
import { Card, PageHeader } from "@/components/ui";
import { getItems, getMe, getSuppliers } from "@/lib/data";
import { todayISO } from "@/lib/stock/engine";

export const metadata = { title: "Receive stock" };

export default async function ReceivePage({ searchParams }: { searchParams: Promise<{ item?: string }> }) {
  const { profile } = await getMe();
  if (!can.stock(profile.role)) redirect("/");
  const [{ item = "" }, items, suppliers] = await Promise.all([searchParams, getItems(), getSuppliers()]);
  return (
    <>
      <PageHeader title="Receive stock" sub="Every delivery is a batch with its own expiry date. Same batch number tops up the batch." />
      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <Card className="p-7">
          <ReceiveForm items={items} suppliers={suppliers} initialItem={item} today={todayISO()} />
        </Card>
        <aside className="space-y-3 text-sm text-muted">
          <div className="rounded-3xl border border-line bg-paper/60 p-6">
            <div className="font-semibold text-ink">Checks on save</div>
            <ul className="mt-2 list-disc space-y-1 pl-4">
              <li>Expiry must be after today.</li>
              <li>A known batch number with a different expiry is refused, so typos don&apos;t split stock.</li>
              <li>Each delivery is logged with your name and time.</li>
            </ul>
          </div>
        </aside>
      </div>
    </>
  );
}
