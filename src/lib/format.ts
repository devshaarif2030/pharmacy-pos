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

export const dateTime = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });

export const itemLabel = (i: { name: string; strength: string | null; form: string }) =>
  [i.name, i.strength].filter(Boolean).join(" ");
