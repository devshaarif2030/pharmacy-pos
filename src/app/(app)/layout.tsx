import { Suspense } from "react";
import { signOut } from "@/app/login/actions";
import { IconCross, IconLogout, IconSearch } from "@/components/icons";
import { Nav } from "@/components/Nav";
import { getItems, getMe } from "@/lib/data";
import { needsReorder } from "@/lib/stock/engine";
import { ROLE_LABEL } from "@/lib/types";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}

function Logo() {
  return (
    <div className="flex items-center gap-3">
      <span className="glow grid h-10 w-10 place-items-center rounded-xl text-white ring-1 ring-black/5">
        <IconCross className="h-4 w-4" />
      </span>
      <div className="leading-tight">
        <div className="text-[17px] font-semibold tracking-tight">Pharmacy POS</div>
        <div className="text-xs text-muted">Demo Medical Store</div>
      </div>
    </div>
  );
}

function ShellSkeleton() {
  return (
    <div className="min-h-dvh lg:flex">
      <aside className="border-r border-line px-6 py-7 lg:h-dvh lg:w-72"><Logo /></aside>
      <div className="flex-1 px-10 py-8">
        <div className="h-9 w-64 animate-pulse rounded-lg bg-paper" />
        <div className="mt-8 grid gap-5 lg:grid-cols-[1.4fr_1fr_1fr]">
          {[0, 1, 2].map((i) => <div key={i} className="h-60 animate-pulse rounded-3xl bg-paper" />)}
        </div>
      </div>
    </div>
  );
}

async function Shell({ children }: { children: React.ReactNode }) {
  const [{ profile }, items] = await Promise.all([getMe(), getItems()]);
  const reorderCount = items.filter(needsReorder).length;
  const initials = (profile.full_name || "User").replace(/\(.*\)/, "").trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();

  return (
    <div className="min-h-dvh lg:flex">
      <aside className="no-print flex flex-col border-b border-line bg-card lg:sticky lg:top-0 lg:h-dvh lg:w-72 lg:shrink-0 lg:border-b-0 lg:border-r">
        <div className="px-6 py-6 lg:px-7 lg:py-7"><Logo /></div>
        <Nav reorderCount={reorderCount} role={profile.role} />
        <div className="mt-auto hidden px-4 pb-6 lg:block">
          <div className="mb-4 rounded-2xl bg-paper p-4 text-xs leading-relaxed text-muted">
            <span className="mb-1 inline-flex rounded-full bg-ink px-2 py-0.5 text-[10px] font-semibold tracking-wider text-mint">DEMO</span>
            <p>Fictional store, items and numbers. Data resets every night.</p>
          </div>
          <form action={signOut}>
            <button className="flex w-full items-center gap-3 rounded-full border-t border-line px-4 pt-4 text-[15px] text-ink/80 hover:text-ink">
              <IconLogout className="h-[18px] w-[18px]" /> Log out
            </button>
          </form>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="no-print flex flex-wrap items-center justify-end gap-3 px-5 pt-6 lg:px-12">
          <form action="/stock" className="relative order-last w-full sm:order-none sm:w-80">
            <IconSearch className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input name="q" placeholder="Search medicines and supplies" className="h-11 w-full rounded-full border border-line bg-card pl-11 pr-4 text-sm outline-none placeholder:text-muted/70 focus:border-ink/30" />
          </form>
          <span className="hidden h-11 items-center rounded-full border border-line px-4 text-xs font-medium text-muted sm:inline-flex">
            <span className="mr-2 h-2 w-2 rounded-full bg-[#e11d48] shadow-[0_0_8px_#e11d48]" /> Demo data
          </span>
          <div className="flex h-11 items-center gap-3 rounded-full border border-line pl-1.5 pr-4">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-ink text-xs font-semibold text-white">{initials}</span>
            <div className="leading-tight">
              <div className="text-sm font-medium">{(profile.full_name || "Signed in").replace(" (DEMO)", "")}</div>
              <div className="text-[11px] text-muted">{ROLE_LABEL[profile.role] ?? profile.role}</div>
            </div>
            <form action={signOut} className="lg:hidden"><button className="ml-1 text-muted hover:text-ink" aria-label="Log out"><IconLogout className="h-4 w-4" /></button></form>
          </div>
        </header>
        <main className="print-full mx-auto max-w-[1400px] px-5 pb-16 pt-6 lg:px-12">{children}</main>
      </div>
    </div>
  );
}
