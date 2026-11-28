// Small stroke icons, 20px grid.
type P = { className?: string };
const base = "h-5 w-5 shrink-0";
const S = ({ d, className }: P & { d: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" className={className ?? base} aria-hidden>
    <path d={d} />
  </svg>
);
export const IconDashboard = (p: P) => <S {...p} d="M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-3H4zM14 7h6V4h-6z" />;
export const IconStock = (p: P) => <S {...p} d="M3 7l9-4 9 4-9 4-9-4zM3 7v10l9 4 9-4V7M12 11v10" />;
export const IconIn = (p: P) => <S {...p} d="M12 3v12m0 0l-4-4m4 4l4-4M4 17v2a2 2 0 002 2h12a2 2 0 002-2v-2" />;
export const IconOut = (p: P) => <S {...p} d="M12 15V3m0 0L8 7m4-4l4 4M4 17v2a2 2 0 002 2h12a2 2 0 002-2v-2" />;
export const IconReorder = (p: P) => <S {...p} d="M4 4h2l2.4 11.2a2 2 0 002 1.6h7.2a2 2 0 002-1.5L21 8H7M10 21h.01M17 21h.01" />;
export const IconLog = (p: P) => <S {...p} d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" />;
export const IconAlert = (p: P) => <S {...p} d="M12 9v4m0 4h.01M10.3 3.9L2.4 18a2 2 0 001.7 3h15.8a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z" />;
export const IconClock = (p: P) => <S {...p} d="M12 7v5l3 2M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />;
export const IconArrow = (p: P) => <S {...p} d="M5 12h14m-6-6l6 6-6 6" />;
export const IconPlus = (p: P) => <S {...p} d="M12 5v14M5 12h14" />;
export const IconSearch = (p: P) => <S {...p} d="M21 21l-4.3-4.3M10.5 18a7.5 7.5 0 110-15 7.5 7.5 0 010 15z" />;
export const IconLogout = (p: P) => <S {...p} d="M15 12H4m0 0l4-4m-4 4l4 4M14 4h4a2 2 0 012 2v12a2 2 0 01-2 2h-4" />;
export const IconDownload = (p: P) => <S {...p} d="M12 4v12m0 0l-4-4m4 4l4-4M4 20h16" />;
export const IconPrint = (p: P) => <S {...p} d="M7 9V3h10v6M7 17H5a2 2 0 01-2-2v-4a2 2 0 012-2h14a2 2 0 012 2v4a2 2 0 01-2 2h-2M7 14h10v7H7z" />;
export const IconCross = (p: P) => (
  <svg viewBox="0 0 24 24" className={p.className ?? base} aria-hidden>
    <path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z" fill="currentColor" />
  </svg>
);
export const IconPos = (p: P) => <S {...p} d="M3 5h18v10H3zM7 19h10M12 15v4M7 9h4" />;
export const IconReceipt = (p: P) => <S {...p} d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6M9 16h3" />;
export const IconCash = (p: P) => <S {...p} d="M3 7h18v10H3zM12 15a3 3 0 100-6 3 3 0 000 6zM6 10v.01M18 14v.01" />;
