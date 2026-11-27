import Link from "next/link";

export function PageHeader({ title, sub, actions }: { title: string; sub?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {sub && <p className="mt-1 text-sm text-muted">{sub}</p>}
      </div>
      {actions && <div className="no-print flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Card({ children, className = "", title, action }: { children: React.ReactNode; className?: string; title?: string; action?: React.ReactNode }) {
  return (
    <section className={`rounded-xl border border-line bg-card ${className}`}>
      {title && (
        <header className="flex items-center justify-between border-b border-line px-5 py-3">
          <h2 className="text-sm font-semibold">{title}</h2>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

export const btn = {
  primary: "inline-flex items-center justify-center gap-2 rounded-lg bg-pine px-4 py-2 text-sm font-medium text-white hover:bg-pine-2 disabled:opacity-50",
  ghost: "inline-flex items-center justify-center gap-2 rounded-lg border border-line bg-card px-4 py-2 text-sm font-medium text-ink hover:bg-paper",
  danger: "inline-flex items-center justify-center gap-2 rounded-lg bg-expired px-4 py-2 text-sm font-medium text-white hover:opacity-90",
};

export const input =
  "w-full rounded-lg border border-line bg-white px-3 py-2 text-sm outline-none placeholder:text-muted/60 focus:border-leaf focus:ring-2 focus:ring-leaf/20";

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export function ButtonLink({ href, children, variant = "ghost" }: { href: string; children: React.ReactNode; variant?: keyof typeof btn }) {
  return (
    <Link href={href} className={btn[variant]}>
      {children}
    </Link>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="px-5 py-10 text-center text-sm text-muted">{children}</div>;
}

export function Notice({ tone, children }: { tone: "ok" | "error"; children: React.ReactNode }) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`rounded-lg px-4 py-3 text-sm ${tone === "ok" ? "bg-leaf-soft text-leaf" : "bg-expired-soft text-expired"}`}
    >
      {children}
    </div>
  );
}

export const th = "px-5 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wide text-muted";
export const td = "px-5 py-3 text-sm";
