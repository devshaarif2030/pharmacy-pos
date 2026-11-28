"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconDashboard, IconIn, IconLog, IconOut, IconReorder, IconStock } from "./icons";

const groups = [
  { label: "Overview", links: [
    { href: "/", label: "Dashboard", Icon: IconDashboard },
    { href: "/stock", label: "Stock", Icon: IconStock },
  ] },
  { label: "Operations", links: [
    { href: "/receive", label: "Receive", Icon: IconIn },
    { href: "/dispense", label: "Dispense", Icon: IconOut },
    { href: "/reorder", label: "Reorder", Icon: IconReorder },
  ] },
  { label: "Records", links: [{ href: "/activity", label: "Activity log", Icon: IconLog }] },
];

export function Nav({ reorderCount }: { reorderCount: number }) {
  const path = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto px-4 pb-3 lg:block lg:space-y-6 lg:overflow-visible lg:pb-0">
      {groups.map((g) => (
        <div key={g.label} className="flex gap-1 lg:block lg:space-y-1">
          <div className="hidden px-4 pb-1 text-[11px] font-medium uppercase tracking-[0.12em] text-muted/80 lg:block">{g.label}</div>
          {g.links.map(({ href, label, Icon }) => {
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
      ))}
    </nav>
  );
}
