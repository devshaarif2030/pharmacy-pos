const currency = process.env.NEXT_PUBLIC_CURRENCY || "USD";

export const money = (n: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency, minimumFractionDigits: Math.abs(n) >= 10000 ? 0 : 2, maximumFractionDigits: Math.abs(n) >= 10000 ? 0 : 2 }).format(n);

export const num = (n: number) => new Intl.NumberFormat("en-US").format(n);

export const date = (iso: string) =>
  new Date(iso.length === 10 ? iso + "T00:00:00Z" : iso).toLocaleDateString("en-GB", {
    day: "2-digit", month: "short", year: "numeric", timeZone: "UTC",
  });

/** Store time zone (IANA name). Bills, shifts and "today" use store time. */
export const STORE_TZ = process.env.NEXT_PUBLIC_STORE_TZ || "UTC";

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

export const CURRENCY = currency;

/** Hour of day (0 to 23) of an instant in store time. */
export const storeHour = (iso: string) =>
  Number(new Intl.DateTimeFormat("en-GB", { timeZone: STORE_TZ, hour: "2-digit", hourCycle: "h23" }).format(new Date(iso)));

/** Hour and minute of an instant in store time. */
export const storeTime = (iso: string | Date) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: STORE_TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso));

/** Long date like "Sunday, 29 November 2026" in store time. */
export const longDate = (d: Date) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: STORE_TZ, weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(d);
