import {
  CONTRACT_KINDS,
  DIRECTIONS,
  INSTRUMENT_TYPES,
  type ContractKind,
  type Direction,
  type InstrumentType,
} from "@/db/schema";

export type FieldErrors = Record<string, string>;
export type Parsed<T> = { ok: true; data: T } | { ok: false; errors: FieldErrors };

const str = (fd: FormData, key: string) => {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim() : "";
};

/** Parses a decimal typed with a dot or a Polish comma; "" → null. */
export function parseDecimal(raw: string): number | null | "invalid" {
  if (raw === "") return null;
  const n = Number(raw.replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) ? n : "invalid";
}

const DATETIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

export type TradeInput = {
  instrumentId: number;
  direction: Direction;
  openedAt: string;
  closedAt: string | null;
  entryPrice: number;
  exitPrice: number | null;
  size: number;
  profit: number | null;
  rating: number | null;
  description: string | null;
  tagIds: number[];
};

export function parseTradeForm(fd: FormData): Parsed<TradeInput> {
  const errors: FieldErrors = {};
  const instrumentId = Number(str(fd, "instrumentId"));
  if (!Number.isInteger(instrumentId) || instrumentId <= 0) errors.instrumentId = "Wybierz instrument.";

  const direction = str(fd, "direction") as Direction;
  if (!DIRECTIONS.includes(direction)) errors.direction = "Wybierz kierunek.";

  const openedAt = str(fd, "openedAt");
  if (!DATETIME.test(openedAt)) errors.openedAt = "Podaj datę i godzinę otwarcia.";
  const closedAtRaw = str(fd, "closedAt");
  const closedAt = closedAtRaw === "" ? null : closedAtRaw;
  if (closedAt !== null && !DATETIME.test(closedAt)) errors.closedAt = "Nieprawidłowa data zamknięcia.";
  if (closedAt && DATETIME.test(openedAt) && closedAt < openedAt)
    errors.closedAt = "Zamknięcie nie może być przed otwarciem.";

  const num = (key: string, label: string, required: boolean, positive = false) => {
    const v = parseDecimal(str(fd, key));
    if (v === "invalid") {
      errors[key] = `${label}: nieprawidłowa liczba.`;
      return null;
    }
    if (v === null && required) errors[key] = `${label}: pole wymagane.`;
    if (v !== null && positive && v <= 0) errors[key] = `${label}: musi być większe od zera.`;
    return v;
  };
  const entryPrice = num("entryPrice", "Cena otwarcia", true, true);
  const exitPrice = num("exitPrice", "Cena zamknięcia", false, true);
  const size = num("size", "Wielkość pozycji", true, true);
  const profit = num("profit", "Zysk / strata", false);

  const ratingRaw = str(fd, "rating");
  const rating = ratingRaw === "" ? null : Number(ratingRaw);
  if (rating !== null && !(Number.isInteger(rating) && rating >= 1 && rating <= 5))
    errors.rating = "Ocena musi być od 1 do 5.";

  const description = str(fd, "description") || null;
  const tagIds = [
    ...new Set(
      fd
        .getAll("tagIds")
        .map((v) => Number(v))
        .filter((n) => Number.isInteger(n) && n > 0),
    ),
  ];

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    data: {
      instrumentId,
      direction,
      openedAt,
      closedAt,
      entryPrice: entryPrice!,
      exitPrice,
      size: size!,
      profit,
      rating,
      description,
      tagIds,
    },
  };
}

export type InstrumentInput = {
  symbol: string;
  name: string | null;
  type: InstrumentType;
  contractKind: ContractKind;
  pipSize: number;
  notes: string | null;
};

export function parseInstrumentForm(fd: FormData): Parsed<InstrumentInput> {
  const errors: FieldErrors = {};
  const symbol = str(fd, "symbol").toUpperCase();
  if (!symbol) errors.symbol = "Podaj symbol.";
  const type = str(fd, "type") as InstrumentType;
  if (!INSTRUMENT_TYPES.includes(type)) errors.type = "Wybierz typ.";
  const contractKind = str(fd, "contractKind") as ContractKind;
  if (!CONTRACT_KINDS.includes(contractKind)) errors.contractKind = "Wybierz rodzaj kontraktu.";
  const pip = parseDecimal(str(fd, "pipSize"));
  if (pip === null || pip === "invalid" || pip <= 0) errors.pipSize = "Wielkość pipsa musi być liczbą większą od zera.";
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    data: {
      symbol,
      name: str(fd, "name") || null,
      type,
      contractKind,
      pipSize: pip as number,
      notes: str(fd, "notes") || null,
    },
  };
}

export const ALLOWED_IMAGE_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
};
export const MAX_SCREENSHOT_BYTES = 15 * 1024 * 1024;

export const MAX_TAG_POINTS = 100;

/** Tag points from a form field: a whole number from -100 to 100, empty means 0. */
export function parseTagPoints(value: string): number | "invalid" {
  const text = value.trim().replace("−", "-");
  if (text === "") return 0;
  if (!/^[+-]?\d+$/.test(text)) return "invalid";
  const n = Number(text);
  return Math.abs(n) > MAX_TAG_POINTS ? "invalid" : n;
}
