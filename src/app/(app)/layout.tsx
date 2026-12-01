import Link from "next/link";
import { Suspense } from "react";
import { signOut } from "@/app/login/actions";
import { IconLogout, IconSearch } from "@/components/icons";
import { Nav } from "@/components/Nav";
import { getItems, getMe } from "@/lib/data";
import { needsReorder } from "@/lib/stock/engine";
import { ROLE_LABEL } from "@/lib/types";
import { CURRENCY } from "@/lib/format";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}

function Logo() {
  return (
    <div className="flex shrink-0 items-center gap-2.5">
      <span className="grid h-9 w-9 place-items-center rounded-[10px] bg-maroon text-sm font-bold text-white">Rx</span>
      <span className="text-base font-semibold tracking-tight">Pharmacy POS</span>
      <span className="rounded-full bg-rose-soft px-2 py-0.5 text-[10px] font-semibold tracking-[0.08em] text-maroon">DEMO</span>
    </div>
  );
}

function ShellSkeleton() {
  return (
    <div className="min-h-dvh">
      <header className="border-b border-line bg-[#fbf9f5] px-5 py-4 lg:px-10"><Logo /></header>
      <div className="mx-auto max-w-[1440px] px-5 py-8 lg:px-10">
        <div className="h-10 w-72 animate-pulse rounded-lg bg-paper" />
        <div className="mt-8 grid gap-5 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => <div key={i} className="h-36 animate-pulse rounded-[20px] bg-paper" />)}
        </div>
      </div>
    </div>
  );
}

async function Shell({ children }: { children: React.ReactNode }) {
  const [{ profile }, items] = await Promise.all([getMe(), getItems()]);
  const reorderCount = items.filter(needsReorder).length;
  const name = (profile.full_name || "Signed in").replace(" (DEMO)", "");
  const initials = name.replace(/\(.*\)/, "").trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();

  return (
    <div className="min-h-dvh">
      <header className="no-print sticky top-0 z-30 border-b border-line bg-[#fbf9f5]/90 backdrop-blur">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-x-5 gap-y-3 px-5 py-3.5 lg:px-10 xl:flex-nowrap">
          <Logo />
          <div className="order-last w-full xl:order-none xl:w-auto xl:min-w-0"><Nav reorderCount={reorderCount} role={profile.role} /></div>
          <div className="ml-auto flex shrink-0 items-center gap-2.5">
            <Link href="/stock" aria-label="Search items" title="Search items" className="hidden h-9 w-9 place-items-center rounded-full border border-line bg-card text-muted hover:text-ink md:grid 2xl:hidden"><IconSearch className="h-4 w-4" /></Link>
            <form action="/stock" className="relative hidden 2xl:block">
              <IconSearch className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input name="q" placeholder="Search items" className="h-10 w-52 rounded-full border border-line bg-card pl-10 pr-4 text-sm outline-none placeholder:text-muted/70 focus:border-ink/30" />
            </form>
            <div className="flex items-center gap-2.5">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-ink text-xs font-semibold text-white">{initials}</span>
              <div className="hidden leading-tight sm:block xl:hidden 2xl:block">
                <div className="text-sm font-medium">{name}</div>
                <div className="text-[11px] text-muted">{ROLE_LABEL[profile.role] ?? profile.role}</div>
              </div>
            </div>
            <form action={signOut}>
              <button className="grid h-9 w-9 place-items-center rounded-full border border-line bg-card text-muted hover:text-ink" aria-label="Log out" title="Log out">
                <IconLogout className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="print-full mx-auto max-w-[1440px] px-5 pb-12 pt-8 lg:px-10">{children}</main>
      <footer className="no-print mx-auto flex max-w-[1440px] justify-between px-5 pb-8 text-xs text-muted/80 lg:px-10">
        <span>Pharmacy POS · demo data, fictional, resets nightly</span>
        <span>All amounts in {CURRENCY}</span>
      </footer>
    </div>
  );
}
