import { expiryBucket, type ExpiryBucket } from "@/lib/stock/engine";

const styles: Record<ExpiryBucket, { label: string; cls: string; dot: string }> = {
  expired: { label: "Expired", cls: "bg-expired-soft text-expired", dot: "bg-expired" },
  "30": { label: "≤ 30 days", cls: "bg-d30-soft text-d30", dot: "bg-d30" },
  "60": { label: "≤ 60 days", cls: "bg-d60-soft text-d60", dot: "bg-d60" },
  "90": { label: "≤ 90 days", cls: "bg-d90-soft text-d90", dot: "bg-d90" },
  ok: { label: "OK", cls: "bg-leaf-soft text-leaf", dot: "bg-leaf" },
};

export const bucketStyle = styles;

export function ExpiryChip({ expiry, today }: { expiry: string; today?: string }) {
  const b = expiryBucket(expiry, today);
  const s = styles[b];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ${s.cls}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  );
}

export function LowChip() {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-pine px-2 py-0.5 text-xs font-medium text-mint">
      <span className="h-1.5 w-1.5 rounded-full bg-mint" />
      Reorder
    </span>
  );
}

export function Pill({ children, tone = "muted" }: { children: React.ReactNode; tone?: "muted" | "in" | "out" | "adjust" }) {
  const cls = {
    muted: "bg-line/60 text-muted",
    in: "bg-leaf-soft text-leaf",
    out: "bg-[#e4ecf5] text-[#2a5a8a]",
    adjust: "bg-d60-soft text-d60",
  }[tone];
  return <span className={`inline-flex rounded-md px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${cls}`}>{children}</span>;
}
