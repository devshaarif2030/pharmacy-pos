import { expiryBucket, type ExpiryBucket } from "@/lib/stock/engine";

const styles: Record<ExpiryBucket, { label: string; cls: string; dot: string }> = {
  expired: { label: "Expired", cls: "bg-expired-soft text-expired", dot: "bg-expired" },
  "30": { label: "≤ 30 days", cls: "bg-d30-soft text-d30", dot: "bg-d30" },
  "60": { label: "≤ 60 days", cls: "bg-d60-soft text-d60", dot: "bg-d60" },
  "90": { label: "≤ 90 days", cls: "bg-d90-soft text-d90", dot: "bg-d90" },
  ok: { label: "Good", cls: "bg-leaf-soft text-leaf", dot: "bg-leaf" },
};

export const bucketStyle = styles;

export function ExpiryChip({ expiry, today }: { expiry: string; today?: string }) {
  const s = styles[expiryBucket(expiry, today)];
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${s.cls}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  );
}

export function LowChip() {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-ink px-2.5 py-1 text-xs font-medium text-white">
      <span className="h-1.5 w-1.5 rounded-full bg-mint" />
      Reorder
    </span>
  );
}

export function Pill({ children, tone = "muted" }: { children: React.ReactNode; tone?: "muted" | "in" | "out" | "adjust" }) {
  const cls = {
    muted: "bg-paper text-muted",
    in: "bg-leaf-soft text-leaf",
    out: "bg-[#eef2ff] text-[#4338ca]",
    adjust: "bg-d60-soft text-d60",
  }[tone];
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${cls}`}>{children}</span>;
}
