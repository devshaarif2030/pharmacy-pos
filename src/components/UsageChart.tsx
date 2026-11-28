import { num } from "@/lib/format";

/** Bar chart of units dispensed per day. Busiest day is highlighted. */
export function UsageChart({ data }: { data: { day: string; units: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.units));
  const peak = data.reduce((p, d, i) => (d.units > data[p].units ? i : p), 0);
  return (
    <div>
      <div className="flex h-52 items-end gap-[5px]">
        {data.map((d, i) => {
          const h = Math.max(3, (d.units / max) * 100);
          const hot = i === peak;
          return (
            <div key={d.day} className="group relative flex h-full flex-1 items-end" title={`${d.day}: ${num(d.units)} units`}>
              {hot && (
                <span className="mono absolute -top-1 left-1/2 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-full bg-white/10 px-2.5 py-1 text-[11px] text-white backdrop-blur">
                  {num(d.units)} units
                </span>
              )}
              <div className={`grow w-full rounded-full ${hot ? "bar-hot" : "bar-glow"} group-hover:opacity-100`} style={{ height: `${h}%`, opacity: hot ? 1 : 0.85, "--d": `${i * 18}ms` } as React.CSSProperties} />
            </div>
          );
        })}
      </div>
      <div className="mt-3 flex gap-[5px] text-[10px] text-white/45">
        {data.map((d, i) => (
          <div key={d.day} className="flex-1 text-center">
            {i % 5 === 0 ? new Date(d.day + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }) : ""}
          </div>
        ))}
      </div>
    </div>
  );
}
