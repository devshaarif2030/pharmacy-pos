"use client";
import { IconPrint } from "@/components/icons";
import { btn } from "@/components/ui";

export function PrintButton() {
  return <button onClick={() => window.print()} className={btn.ghost}><IconPrint className="h-4 w-4" /> Print / PDF</button>;
}
