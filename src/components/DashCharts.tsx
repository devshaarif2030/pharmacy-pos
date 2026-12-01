/** Small SVG charts for the dashboard. Server rendered, no client JS. */

const W = 820;

/** Smooth area chart with the peak point called out. */
export function AreaChart({ points, fmt, peakLabel }: { points: { label: string; value: number }[]; fmt: (n: number) => string; peakLabel: (i: number) => string }) {
  const H = 270, L = 48, R = 26, T = 56, B = 30;
  const n = points.length;
  const rawMax = Math.max(1, ...points.map((p) => p.value));
  const step = niceStep(rawMax / 4);
  const max = step * 4;
  const x = (i: number) => (n === 1 ? (L + W - R) / 2 : L + (i * (W - L - R)) / (n - 1));
  const y = (v: number) => T + (1 - v / max) * (H - T - B);
  const P = points.map((p, i) => [x(i), y(p.value)] as const);
  let d = `M${P[0][0]},${P[0][1]}`;
  for (let i = 0; i < n - 1; i++) {
    const p0 = P[i - 1] ?? P[i], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2] ?? p2;
    const floor = (v: number) => Math.min(v, y(0)); // keep the curve from dipping below zero
    d += `C${p1[0] + (p2[0] - p0[0]) / 6},${floor(p1[1] + (p2[1] - p0[1]) / 6)},${p2[0] - (p3[0] - p1[0]) / 6},${floor(p2[1] - (p3[1] - p1[1]) / 6)},${p2[0]},${p2[1]}`;
  }
  const peak = points.reduce((b, p, i) => (p.value > points[b].value ? i : b), 0);
  const every = Math.ceil(n / 10);
  const [px, py] = P[peak];
  const tipX = Math.min(Math.max(px, L + 60), W - R - 60);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Chart">
      <defs>
        <linearGradient id="area-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7f1d2d" stopOpacity="0.28" />
          <stop offset="1" stopColor="#7f1d2d" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0, 1, 2, 3, 4].map((k) => (
        <g key={k}>
          <line x1={L} x2={W - R} y1={y(k * step)} y2={y(k * step)} stroke="#efeae2" strokeDasharray={k ? "3 4" : undefined} />
          <text x={L - 10} y={y(k * step) + 4} textAnchor="end" fontSize="11.5" fill="#9a978e">{fmt(k * step)}</text>
        </g>
      ))}
      {points.map((p, i) => (i % every === 0 || i === n - 1) && (
        <text key={i} x={x(i)} y={H - 8} textAnchor="middle" fontSize="11.5" fill="#9a978e">{p.label}</text>
      ))}
      {n > 1 && <path d={`${d}L${P[n - 1][0]},${y(0)}L${P[0][0]},${y(0)}Z`} fill="url(#area-fill)" />}
      {n > 1 && <path d={d} fill="none" stroke="#7f1d2d" strokeWidth="2.5" />}
      {P.map(([cx, cy], i) => n <= 24 || i === peak ? (
        <circle key={i} cx={cx} cy={cy} r={i === peak ? 5 : 3} fill={i === peak ? "#7f1d2d" : "#fff"} stroke="#7f1d2d" strokeWidth="2" />
      ) : null)}
      <line x1={px} x2={px} y1={py + 6} y2={y(0)} stroke="#7f1d2d" strokeDasharray="2 3" strokeOpacity="0.5" />
      <rect x={tipX - 62} y={py - 52} width="124" height="40" rx="9" fill="#121410" />
      <text x={tipX} y={py - 35} textAnchor="middle" fontSize="11" fill="#b9b6ad">{peakLabel(peak)}</text>
      <text x={tipX} y={py - 19} textAnchor="middle" fontSize="13" fontWeight="600" fill="#fff">{fmt(points[peak].value)}</text>
    </svg>
  );
}

function niceStep(raw: number) {
  const pow = 10 ** Math.floor(Math.log10(Math.max(raw, 1e-9)));
  const f = raw / pow;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * pow;
}

export function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) return null;
  const w = 130, h = 40, mn = Math.min(...values) * 0.9, mx = Math.max(...values) * 1.02;
  const pts = values.map((v, i) => [3 + (i * (w - 6)) / (values.length - 1), h - 4 - ((v - mn) / Math.max(1, mx - mn)) * (h - 10)]);
  const line = pts.map((p) => p.join(",")).join(" ");
  const last = pts[pts.length - 1];
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden>
      <path d={`M${line.replaceAll(" ", "L")}L${last[0]},${h}L3,${h}Z`} fill="rgb(201 138 149 / 0.18)" />
      <polyline points={line} fill="none" stroke="#a3354a" strokeWidth="2" strokeLinejoin="round" />
      <circle cx={last[0]} cy={last[1]} r="3.5" fill="#7f1d2d" />
    </svg>
  );
}

/** Two-part donut (e.g. card and cash) with a centre figure. */
export function Donut({ parts, centre, caption }: { parts: { value: number; color: string }[]; centre: string; caption: string }) {
  const c = 85, r = 66, sw = 20, C = 2 * Math.PI * r;
  const total = parts.reduce((s, p) => s + p.value, 0);
  const shown = parts.filter((p) => p.value > 0);
  const gap = shown.length > 1 ? 0.012 : 0;
  let at = 0;
  return (
    <svg width="170" height="170" viewBox="0 0 170 170" className="shrink-0" aria-hidden>
      <circle cx={c} cy={c} r={r} fill="none" stroke="#f2ede5" strokeWidth={sw} />
      {total > 0 && shown.map((p, i) => {
        const frac = p.value / total;
        const el = (
          <circle key={i} cx={c} cy={c} r={r} fill="none" stroke={p.color} strokeWidth={sw} strokeLinecap="round"
            strokeDasharray={`${Math.max(0, C * (frac - gap))} ${C}`} transform={`rotate(${-90 + 360 * (at + gap / 2)} ${c} ${c})`} />
        );
        at += frac;
        return el;
      })}
      <text x={c} y={c - 2} textAnchor="middle" fontSize="22" fontWeight="600" fill="#121410">{centre}</text>
      <text x={c} y={c + 17} textAnchor="middle" fontSize="11.5" fill="#6f6d66">{caption}</text>
    </svg>
  );
}
