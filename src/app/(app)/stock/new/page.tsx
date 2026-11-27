import { redirect } from "next/navigation";
import { ItemForm } from "@/components/ItemForm";
import { Card, PageHeader } from "@/components/ui";
import { getItems, getMe, getSuppliers } from "@/lib/data";

export const metadata = { title: "Add item" };

export default async function NewItem() {
  const [{ profile }, items, suppliers] = await Promise.all([getMe(), getItems(), getSuppliers()]);
  if (profile.role !== "admin") redirect("/stock");
  return (
    <>
      <PageHeader title="Add item" sub="Set the reorder point once. The reorder list does the rest." />
      <Card className="p-5"><ItemForm suppliers={suppliers} categories={[...new Set(items.map((i) => i.category))]} /></Card>
    </>
  );
}
