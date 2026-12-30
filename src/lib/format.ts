const LOCALE = "pl-PL";

export function formatMoney(value: number | null | undefined, currency: string) {
  if (value == null) return "—";
  return new Intl.NumberFormat(LOCALE, { style: "currency", currency, signDisplay: "exceptZero" }).format(value);
}

export function formatPips(value: number | null | undefined) {
  if (value == null) return "—";
  return new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 1, signDisplay: "exceptZero" }).format(value);
}

export function formatNumber(value: number | null | undefined, maxDigits = 6) {
  if (value == null) return "—";
  return new Intl.NumberFormat(LOCALE, { maximumFractionDigits: maxDigits }).format(value);
}

export function formatPercent(value: number | null | undefined) {
  if (value == null) return "—";
  return new Intl.NumberFormat(LOCALE, { style: "percent", maximumFractionDigits: 0 }).format(value);
}

/** "2026-12-15T09:30" → "15.12.2026 09:30". Kept as plain text: no time zone shifts. */
export function formatDateTime(value: string | null | undefined) {
  if (!value) return "—";
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value);
  return m ? `${m[3]}.${m[2]}.${m[1]} ${m[4]}:${m[5]}` : value;
}

/** "2026-12-15" → "15.12.2026". */
export function formatDate(value: string) {
  return value.split("-").reverse().join(".");
}

export function resultClass(value: number | null | undefined) {
  if (value == null || value === 0) return "text-slate-500";
  return value > 0 ? "text-emerald-600" : "text-rose-600";
}

export const INSTRUMENT_TYPE_LABELS: Record<string, string> = {
  forex: "Forex",
  index: "Indeks",
  stock: "Akcja",
  commodity: "Surowiec",
  crypto: "Krypto",
  other: "Inne",
};

export const CONTRACT_KIND_LABELS: Record<string, string> = {
  cfd: "CFD",
  spot: "Rzeczywisty",
};

/** Tag points with a sign: "+3", "−2", "0". */
export function formatPoints(value: number | null | undefined) {
  if (value == null) return "—";
  return new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 1, signDisplay: "exceptZero" }).format(value);
}
