import { Suspense } from "react";
import { signOut } from "@/app/login/actions";
import { IconCross, IconLogout } from "@/components/icons";
import { Nav } from "@/components/Nav";
import { getItems, getMe } from "@/lib/data";
import { needsReorder } from "@/lib/stock/engine";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}

function ShellSkeleton() {
  return (
    <div className="min-h-dvh lg:flex">
      <aside className="bg-pine lg:h-dvh lg:w-60" />
      <div className="flex-1 px-10 py-8">
        <div className="h-7 w-56 animate-pulse rounded bg-line" />
        <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => <div key={i} className="h-28 animate-pulse rounded-xl bg-line/60" />)}
        </div>
      </div>
    </div>
  );
}

async function Shell({ children }: { children: React.ReactNode }) {
  const [{ profile }, items] = await Promise.all([getMe(), getItems()]);
  const reorderCount = items.filter(needsReorder).length;

  return (
    <div className="min-h-dvh lg:flex">
      <aside className="no-print flex flex-col bg-pine text-white lg:sticky lg:top-0 lg:h-dvh lg:w-60 lg:shrink-0">
        <div className="flex items-center gap-2.5 px-6 py-5">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-mint text-pine">
            <IconCross className="h-4 w-4" />
          </span>
          <div className="leading-tight">
            <div className="text-sm font-semibold">Clinic Stock</div>
            <div className="text-[11px] text-white/50">Demo Family Clinic</div>
          </div>
        </div>
        <Nav reorderCount={reorderCount} />
        <div className="mt-auto hidden border-t border-white/10 px-6 py-4 lg:block">
          <div className="text-sm">{profile.full_name || "Signed in"}</div>
          <div className="mt-0.5 flex items-center justify-between">
            <span className="text-[11px] uppercase tracking-wider text-mint">{profile.role}</span>
            <form action={signOut}>
              <button className="flex items-center gap-1 text-xs text-white/60 hover:text-white">
                <IconLogout className="h-4 w-4" /> Sign out
              </button>
            </form>
          </div>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <div className="demo-stripe no-print flex items-center justify-between gap-3 px-6 py-1.5 text-[11px] text-white/80">
          <span>
            <b className="text-mint">DEMO</b> · Fictional clinic, items and numbers. Not real stock. Data resets every night.
          </span>
          <form action={signOut} className="lg:hidden">
            <button className="text-white/70 hover:text-white">Sign out ({profile.role})</button>
          </form>
        </div>
        <main className="print-full mx-auto max-w-6xl px-5 py-8 lg:px-10">{children}</main>
      </div>
    </div>
  );
}
