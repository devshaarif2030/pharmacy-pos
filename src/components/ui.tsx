import Link from "next/link";

export function PageHeader({ title, sub, actions }: { title: string; sub?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-[32px] font-semibold leading-tight tracking-[-0.02em]">{title}</h1>
        {sub && <p className="mt-1.5 text-[15px] text-muted">{sub}</p>}
      </div>
      {actions && <div className="no-print flex flex-wrap gap-2.5">{actions}</div>}
    </div>
  );
}

export function Card({ children, className = "", title, sub, action }: { children: React.ReactNode; className?: string; title?: string; sub?: string; action?: React.ReactNode }) {
  return (
    <section className={`rounded-3xl border border-line bg-card shadow-[0_1px_2px_rgb(0_0_0/0.03)] ${className}`}>
      {title && (
        <header className="flex flex-wrap items-start justify-between gap-3 px-7 pb-4 pt-6">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
            {sub && <p className="mt-0.5 text-sm text-muted">{sub}</p>}
          </div>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

export const btn = {
  primary: "inline-flex h-11 items-center justify-center gap-2 rounded-full bg-ink px-5 text-[15px] font-medium text-white transition hover:bg-pine-2 disabled:opacity-40",
  ghost: "inline-flex h-11 items-center justify-center gap-2 rounded-full border border-line bg-card px-5 text-[15px] font-medium text-ink transition hover:border-ink/20",
  danger: "inline-flex h-11 items-center justify-center gap-2 rounded-full bg-expired px-5 text-[15px] font-medium text-white hover:opacity-90",
};

export const input =
  "h-11 w-full rounded-xl border border-line bg-card px-4 text-[15px] outline-none transition placeholder:text-muted/60 focus:border-ink/40 focus:ring-4 focus:ring-ink/5";

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-medium">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export function ButtonLink({ href, children, variant = "ghost" }: { href: string; children: React.ReactNode; variant?: keyof typeof btn }) {
  return <Link href={href} className={btn[variant]}>{children}</Link>;
}

export function Segmented({ items }: { items: { href: string; label: string; active: boolean }[] }) {
  return (
    <div className="inline-flex max-w-full overflow-x-auto rounded-full border border-line bg-card p-1 [scrollbar-width:none]">
      {items.map((t) => (
        <Link key={t.href + t.label} href={t.href} className={`shrink-0 whitespace-nowrap rounded-full px-3.5 sm:px-4 py-1.5 text-sm transition ${t.active ? "bg-ink font-medium text-white" : "text-muted hover:text-ink"}`}>{t.label}</Link>
      ))}
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="px-7 py-14 text-center text-sm text-muted">{children}</div>;
}

export function Notice({ tone, children }: { tone: "ok" | "error"; children: React.ReactNode }) {
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`rounded-2xl px-4 py-3 text-sm font-medium ${tone === "ok" ? "bg-leaf-soft text-leaf" : "bg-expired-soft text-expired"}`}>
      {children}
    </div>
  );
}

export function IconChip({ children }: { children: React.ReactNode }) {
  return <span className="grid h-10 w-10 place-items-center rounded-xl border border-line bg-paper/60 text-ink/70">{children}</span>;
}

export const th = "px-7 py-3 text-left text-xs font-medium text-muted";
export const td = "px-7 py-4 text-[15px]";
