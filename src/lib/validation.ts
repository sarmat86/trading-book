import {
  CONTRACT_KINDS,
  DIRECTIONS,
  INSTRUMENT_TYPES,
  type ContractKind,
  type Direction,
  type InstrumentType,
} from "@/db/schema";
import type { Leg } from "./legs";
import { parseXUrl } from "./x-post";

export type FieldErrors = Record<string, string>;
export type Parsed<T> = { ok: true; data: T } | { ok: false; errors: FieldErrors };

const str = (fd: FormData, key: string) => {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim() : "";
};

const readTagIds = (fd: FormData) => [
  ...new Set(fd.getAll("tagIds").map(Number).filter((n) => Number.isInteger(n) && n > 0)),
];

/** Parses a decimal typed with a dot or a Polish comma; "" → null. */
export function parseDecimal(raw: string): number | null | "invalid" {
  if (raw === "") return null;
  const n = Number(raw.replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) ? n : "invalid";
}

const DATETIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

/** A part of a trade as typed in the form: every value is text. */
export type LegForm = {
  openedAt: string;
  closedAt: string;
  entryPrice: string;
  exitPrice: string;
  size: string;
  profit: string;
  brokerPositionId: string;
};

const numText = (n: number | null | undefined) => (n == null ? "" : String(n));

/** A saved part in the form's text values. */
export function legToForm(l: Leg): LegForm {
  return {
    openedAt: l.openedAt,
    closedAt: l.closedAt ?? "",
    entryPrice: numText(l.entryPrice),
    exitPrice: numText(l.exitPrice),
    size: numText(l.size),
    profit: numText(l.profit),
    brokerPositionId: l.brokerPositionId ?? "",
  };
}

export const LEG_FIELDS: (keyof LegForm)[] = [
  "openedAt", "closedAt", "entryPrice", "exitPrice", "size", "profit", "brokerPositionId",
];

export type TradeInput = {
  instrumentId: number;
  brokerId: number | null;
  direction: Direction;
  rating: number | null;
  description: string | null;
  tagIds: number[];
  legs: Leg[];
};

/** Reads the parts sent by the form as JSON in the "legs" field. */
function readLegForms(fd: FormData): LegForm[] | null {
  try {
    const raw: unknown = JSON.parse(str(fd, "legs") || "[]");
    if (!Array.isArray(raw)) return null;
    const text = (v: unknown) => (typeof v === "string" ? v.trim() : typeof v === "number" ? String(v) : "");
    return raw.map((l: Record<string, unknown>) =>
      Object.fromEntries(LEG_FIELDS.map((f) => [f, text(l?.[f])])) as LegForm,
    );
  } catch {
    return null;
  }
}

/**
 * Validates one part. Errors go under "legs.<i>.<field>"; returns null when
 * the part has errors.
 */
export function parseLeg(l: LegForm, i: number, errors: FieldErrors): Leg | null {
  const before = Object.keys(errors).length;
  const key = (f: string) => `legs.${i}.${f}`;
  if (!DATETIME.test(l.openedAt)) errors[key("openedAt")] = "Podaj datę i godzinę otwarcia.";
  const closedAt = l.closedAt === "" ? null : l.closedAt;
  if (closedAt !== null && !DATETIME.test(closedAt)) errors[key("closedAt")] = "Nieprawidłowa data zamknięcia.";
  else if (closedAt && DATETIME.test(l.openedAt) && closedAt < l.openedAt)
    errors[key("closedAt")] = "Zamknięcie nie może być przed otwarciem.";

  const num = (field: keyof LegForm, label: string, required: boolean, positive = false) => {
    const v = parseDecimal(l[field]);
    if (v === "invalid") {
      errors[key(field)] = `${label}: nieprawidłowa liczba.`;
      return null;
    }
    if (v === null && required) errors[key(field)] = `${label}: pole wymagane.`;
    if (v !== null && positive && v <= 0) errors[key(field)] = `${label}: musi być większe od zera.`;
    return v;
  };
  const entryPrice = num("entryPrice", "Cena otwarcia", true, true);
  const exitPrice = num("exitPrice", "Cena zamknięcia", false, true);
  const size = num("size", "Wielkość", true, true);
  const profit = num("profit", "Zysk / strata", false);
  const brokerPositionId = l.brokerPositionId.replace(/\s/g, "") || null;
  if (brokerPositionId && brokerPositionId.length > 40) errors[key("brokerPositionId")] = "Numer pozycji jest za długi.";

  if (Object.keys(errors).length > before) return null;
  return {
    openedAt: l.openedAt, closedAt, entryPrice: entryPrice!, exitPrice, size: size!, profit, brokerPositionId,
  };
}

export function parseTradeForm(fd: FormData): Parsed<TradeInput> {
  const errors: FieldErrors = {};
  const instrumentId = Number(str(fd, "instrumentId"));
  if (!Number.isInteger(instrumentId) || instrumentId <= 0) errors.instrumentId = "Wybierz instrument.";

  const direction = str(fd, "direction") as Direction;
  if (!DIRECTIONS.includes(direction)) errors.direction = "Wybierz kierunek.";

  const brokerRaw = str(fd, "brokerId");
  const brokerId = brokerRaw === "" ? null : Number(brokerRaw);
  if (brokerId !== null && !(Number.isInteger(brokerId) && brokerId > 0)) errors.brokerId = "Wybierz brokera z listy.";

  const legForms = readLegForms(fd);
  const legs: Leg[] = [];
  if (legForms === null) errors.legs = "Nieprawidłowe dane części zagrania.";
  else if (legForms.length === 0) errors.legs = "Dodaj co najmniej jedno wejście.";
  else
    legForms.forEach((l, i) => {
      const leg = parseLeg(l, i, errors);
      if (leg) legs.push(leg);
    });
  const seen = new Map<string, number>();
  legForms?.forEach((l, i) => {
    const pid = l.brokerPositionId.replace(/\s/g, "");
    if (!pid) return;
    if (seen.has(pid)) errors[`legs.${i}.brokerPositionId`] = `Numer pozycji ${pid} jest już w części ${seen.get(pid)! + 1}.`;
    else seen.set(pid, i);
  });

  const ratingRaw = str(fd, "rating");
  const rating = ratingRaw === "" ? null : Number(ratingRaw);
  if (rating !== null && !(Number.isInteger(rating) && rating >= 1 && rating <= 5))
    errors.rating = "Ocena musi być od 1 do 5.";

  const description = str(fd, "description") || null;
  const tagIds = readTagIds(fd);

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, data: { instrumentId, brokerId, direction, rating, description, tagIds, legs } };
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

export type ThoughtInput = {
  xPostId: string | null;
  url: string | null;
  author: string | null;
  handle: string | null;
  postedOn: string | null;
  text: string;
  comment: string | null;
  starred: boolean;
  tagIds: number[];
};

/** The link is optional: a thought can also be typed in or be just an image. */
export function parseThoughtForm(fd: FormData): Parsed<ThoughtInput> {
  const errors: FieldErrors = {};
  const rawUrl = str(fd, "url");
  const link = rawUrl ? parseXUrl(rawUrl) : null;
  if (rawUrl && !link) errors.url = "To nie wygląda na link do wpisu na X.";
  const postedOn = str(fd, "postedOn") || null;
  if (postedOn && !/^\d{4}-\d{2}-\d{2}$/.test(postedOn)) errors.postedOn = "Nieprawidłowa data.";
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    data: {
      xPostId: link?.postId ?? null,
      url: link?.url ?? null,
      author: str(fd, "author") || null,
      handle: str(fd, "handle").replace(/^@/, "") || null,
      postedOn,
      // Browsers send textarea line breaks as CRLF.
      text: str(fd, "text").replace(/\r\n/g, "\n"),
      comment: str(fd, "comment").replace(/\r\n/g, "\n") || null,
      starred: str(fd, "starred") === "true",
      tagIds: readTagIds(fd),
    },
  };
}
