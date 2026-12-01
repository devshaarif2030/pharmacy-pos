"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { can, type Role } from "@/lib/types";

type L = { href: string; label: string; show?: (r: Role) => boolean };

const links: L[] = [
  { href: "/", label: "Dashboard" },
  { href: "/pos", label: "POS", show: can.sell },
  { href: "/sales", label: "Sales", show: can.sell },
  { href: "/shift", label: "Shift", show: can.sell },
  { href: "/stock", label: "Stock" },
  { href: "/receive", label: "Receive", show: can.stock },
  { href: "/reorder", label: "Reorder", show: can.stock },
  { href: "/activity", label: "Activity" },
];

/** Top pill navigation. Scrolls sideways on small screens. */
export function Nav({ reorderCount, role }: { reorderCount: number; role: Role }) {
  const path = usePathname();
  const ref = useRef<HTMLElement>(null);
  // On narrow screens, slide the active pill into view
  useEffect(() => {
    const nav = ref.current;
    const on = nav?.querySelector<HTMLElement>("[data-active]");
    if (nav && on) nav.scrollLeft = on.offsetLeft - (nav.clientWidth - on.offsetWidth) / 2;
  }, [path]);
  return (
    <nav ref={ref} className="relative flex max-w-full gap-1 overflow-x-auto rounded-full bg-[#ece7de] p-1 [scrollbar-width:none]">
      {links.filter((l) => !l.show || l.show(role)).map(({ href, label }) => {
        const active = href === "/" ? path === "/" : path.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            data-active={active || undefined}
            className={`flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-medium xl:px-3.5 2xl:px-4 transition-colors ${
              active ? "bg-ink text-white" : "text-ink/70 hover:bg-white/70 hover:text-ink"
            }`}
          >
            {label}
            {href === "/reorder" && reorderCount > 0 && (
              <span className={`num rounded-full px-1.5 text-[11px] font-semibold ${active ? "bg-rose text-ink" : "bg-maroon text-white"}`}>{reorderCount}</span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
