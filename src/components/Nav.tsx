"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { can, type Role } from "@/lib/types";
import { IconCash, IconDashboard, IconIn, IconLog, IconPos, IconReceipt, IconReorder, IconStock } from "./icons";

type L = { href: string; label: string; Icon: (p: { className?: string }) => React.ReactNode; show?: (r: Role) => boolean };

const groups: { label: string; links: L[] }[] = [
  { label: "Counter", links: [
    { href: "/pos", label: "POS", Icon: IconPos, show: can.sell },
    { href: "/sales", label: "Sales", Icon: IconReceipt, show: can.sell },
    { href: "/shift", label: "Cash shift", Icon: IconCash, show: can.sell },
  ] },
  { label: "Overview", links: [
    { href: "/", label: "Dashboard", Icon: IconDashboard },
    { href: "/stock", label: "Stock", Icon: IconStock },
  ] },
  { label: "Store room", links: [
    { href: "/receive", label: "Receive", Icon: IconIn, show: can.stock },
    { href: "/reorder", label: "Reorder", Icon: IconReorder, show: can.stock },
  ] },
  { label: "Records", links: [{ href: "/activity", label: "Activity log", Icon: IconLog }] },
];

export function Nav({ reorderCount, role }: { reorderCount: number; role: Role }) {
  const path = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto px-4 pb-3 lg:block lg:space-y-6 lg:overflow-visible lg:pb-0">
      {groups.map((g) => {
        const links = g.links.filter((l) => !l.show || l.show(role));
        if (links.length === 0) return null;
        return (
          <div key={g.label} className="flex gap-1 lg:block lg:space-y-1">
            <div className="hidden px-4 pb-1 text-[11px] font-medium uppercase tracking-[0.12em] text-muted/80 lg:block">{g.label}</div>
            {links.map(({ href, label, Icon }) => {
              const active = href === "/" ? path === "/" : path.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  className={`flex shrink-0 items-center gap-3 rounded-full px-4 py-2.5 text-[15px] transition-colors ${
                    active ? "bg-ink text-white" : "text-ink/80 hover:bg-paper hover:text-ink"
                  }`}
                >
                  <Icon className="h-[18px] w-[18px]" />
                  <span>{label}</span>
                  {href === "/reorder" && reorderCount > 0 && (
                    <span className={`num ml-auto rounded-full px-2 py-0.5 text-[11px] font-semibold ${active ? "bg-mint text-ink" : "bg-ink text-white"}`}>{reorderCount}</span>
                  )}
                </Link>
              );
            })}
          </div>
        );
      })}
    </nav>
  );
}
