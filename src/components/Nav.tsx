"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconDashboard, IconIn, IconLog, IconOut, IconReorder, IconStock } from "./icons";

const links = [
  { href: "/", label: "Dashboard", Icon: IconDashboard },
  { href: "/stock", label: "Stock", Icon: IconStock },
  { href: "/receive", label: "Receive", Icon: IconIn },
  { href: "/dispense", label: "Dispense", Icon: IconOut },
  { href: "/reorder", label: "Reorder", Icon: IconReorder },
  { href: "/activity", label: "Activity log", Icon: IconLog },
];

export function Nav({ reorderCount }: { reorderCount: number }) {
  const path = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto px-3 lg:flex-col lg:overflow-visible">
      {links.map(({ href, label, Icon }) => {
        const active = href === "/" ? path === "/" : path.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className={`group flex shrink-0 items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
              active ? "bg-pine-2 text-white" : "text-white/65 hover:bg-white/5 hover:text-white"
            }`}
          >
            <Icon className={`h-[18px] w-[18px] ${active ? "text-mint" : ""}`} />
            <span>{label}</span>
            {href === "/reorder" && reorderCount > 0 && (
              <span className="num ml-auto rounded-full bg-mint px-1.5 text-[11px] font-semibold text-pine">{reorderCount}</span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
