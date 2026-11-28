const currency = process.env.NEXT_PUBLIC_CURRENCY || "PKR";

export const money = (n: number) => {
  if (currency === "PKR") {
    const v = new Intl.NumberFormat("en-PK", { maximumFractionDigits: Math.abs(n) >= 1000 || Number.isInteger(n) ? 0 : 2 }).format(Math.abs(n));
    return `${n < 0 ? "-" : ""}Rs ${v}`;
  }
  return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: n >= 1000 ? 0 : 2 }).format(n);
};

export const num = (n: number) => new Intl.NumberFormat("en-US").format(n);

export const date = (iso: string) =>
  new Date(iso.length === 10 ? iso + "T00:00:00Z" : iso).toLocaleDateString("en-GB", {
    day: "2-digit", month: "short", year: "numeric", timeZone: "UTC",
  });

/** The demo store is in Pakistan. Bills, shifts and "today" use store time. */
export const STORE_TZ = process.env.NEXT_PUBLIC_STORE_TZ || "Asia/Karachi";

export const dateTime = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZone: STORE_TZ });

/** YYYY-MM-DD of an instant in store time. */
export const storeDay = (iso: string | Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: STORE_TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
export const storeToday = () => storeDay(new Date());

/** UTC start and end of a store-time day, for querying timestamps. */
export function storeDayRange(day: string) {
  const noon = new Date(day + "T12:00:00Z");
  const local = new Date(noon.toLocaleString("en-US", { timeZone: STORE_TZ }));
  const offsetMs = local.getTime() - new Date(noon.toLocaleString("en-US", { timeZone: "UTC" })).getTime();
  const start = new Date(new Date(day + "T00:00:00Z").getTime() - offsetMs);
  return { start: start.toISOString(), end: new Date(start.getTime() + 86_400_000).toISOString() };
}

export const doctorLabel = (name: string | null) => (name ? (/^dr\.?\s/i.test(name) ? name : `Dr ${name}`) : "");

export const itemLabel = (i: { name: string; strength: string | null; form: string }) =>
  [i.name, i.strength].filter(Boolean).join(" ");
