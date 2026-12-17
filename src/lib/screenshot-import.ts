import { DIRECTIONS, INSTRUMENT_TYPES, type Direction, type InstrumentType } from "@/db/schema";
import type { LegForm } from "./validation";

/**
 * What Claude read from a broker's "position details" screenshot. Every
 * value may be missing: the form shows what was found and the user fills in
 * or corrects the rest before saving.
 */
export type ReadPosition = {
  positionId: string | null;
  symbol: string | null;
  /** Kind of instrument, a hint for adding a symbol that is not on the list yet. */
  instrumentType: InstrumentType | null;
  direction: Direction | null;
  volume: number | null;
  openPrice: number | null;
  /** Local time as shown, "YYYY-MM-DDTHH:mm". */
  openedAt: string | null;
  closePrice: number | null;
  closedAt: string | null;
  /** Result in the account currency, as shown for the position. */
  profit: number | null;
  closed: boolean;
};

/** JSON schema for Claude's structured output; matches `ReadPosition`. */
export const READ_POSITION_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: [
    "positionId", "symbol", "instrumentType", "direction", "volume", "openPrice",
    "openedAt", "closePrice", "closedAt", "profit", "closed",
  ],
  properties: {
    positionId: { type: ["string", "null"], description: "Position number (Nr pozycji / Position ID), digits only." },
    symbol: { type: ["string", "null"], description: "Instrument symbol exactly as shown, e.g. US100, EURUSD, DE40." },
    // An enum may not mix with a nullable type list, so null is a separate branch.
    instrumentType: { anyOf: [{ type: "string", enum: [...INSTRUMENT_TYPES] }, { type: "null" }] },
    direction: {
      anyOf: [{ type: "string", enum: [...DIRECTIONS] }, { type: "null" }],
      description: "Buy = long, Sell = short.",
    },
    volume: { type: ["number", "null"], description: "Volume in lots." },
    openPrice: { type: ["number", "null"] },
    openedAt: { type: ["string", "null"], description: "Open time as shown, formatted YYYY-MM-DDTHH:mm." },
    closePrice: { type: ["number", "null"], description: "Close price; null while the position is open." },
    closedAt: { type: ["string", "null"], description: "Close time, YYYY-MM-DDTHH:mm; null while open." },
    profit: {
      type: ["number", "null"],
      description: "Net result of the position in the account currency (profit after swap and commission when shown).",
    },
    closed: { type: "boolean", description: "true when the screenshot shows a closed position." },
  },
} as const;

const DATETIME = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/;

/** Checks and tidies Claude's answer; anything unusable becomes null. */
export function normalizeRead(raw: unknown): ReadPosition {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const num = (v: unknown) => {
    const n = typeof v === "string" ? Number(v.replace(/\s/g, "").replace(",", ".")) : v;
    return typeof n === "number" && Number.isFinite(n) ? n : null;
  };
  const positive = (v: unknown) => {
    const n = num(v);
    return n != null && n > 0 ? n : null;
  };
  const time = (v: unknown) => {
    const m = typeof v === "string" ? DATETIME.exec(v.trim()) : null;
    return m ? `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}` : null;
  };
  const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
  const pid = text(o.positionId)?.replace(/\D/g, "") || null;
  const closedAt = time(o.closedAt);
  const closePrice = positive(o.closePrice);
  return {
    positionId: pid,
    symbol: text(o.symbol)?.toUpperCase() ?? null,
    instrumentType: INSTRUMENT_TYPES.includes(o.instrumentType as InstrumentType) ? (o.instrumentType as InstrumentType) : null,
    direction: DIRECTIONS.includes(o.direction as Direction) ? (o.direction as Direction) : null,
    volume: positive(o.volume),
    openPrice: positive(o.openPrice),
    openedAt: time(o.openedAt),
    closePrice,
    closedAt,
    profit: num(o.profit),
    closed: o.closed === true || closedAt != null,
  };
}

/** "US100.cash", "us100 cfd" → "US100", so a broker's suffixes still match the list. */
export function symbolKey(symbol: string) {
  return symbol.toUpperCase().replace(/\s+CFD$/, "").replace(/\..*$/, "").replace(/[^A-Z0-9]/g, "");
}

export function matchInstrument<T extends { id: number; symbol: string }>(symbol: string | null, list: T[]): T | null {
  if (!symbol) return null;
  const key = symbolKey(symbol);
  return list.find((i) => symbolKey(i.symbol) === key) ?? null;
}

const text = (n: number | null) => (n == null ? "" : String(n));

/** The screenshot as one part of a trade, in the form's text values. */
export function legFromRead(r: ReadPosition): LegForm {
  return {
    brokerPositionId: r.positionId ?? "",
    openedAt: r.openedAt ?? "",
    entryPrice: text(r.openPrice),
    size: text(r.volume),
    closedAt: r.closed ? r.closedAt ?? "" : "",
    exitPrice: r.closed ? text(r.closePrice) : "",
    profit: r.closed ? text(r.profit) : "",
  };
}

/**
 * What the screenshot does to an existing trade:
 * - "close": the part with this position number gets its close and profit,
 * - "update": that part is already closed, or still open, so it is refreshed,
 * - "add": no part has this number yet, so it is added as an add-on.
 */
export type ApplyMode = "close" | "update" | "add";

export function applyToLegs(legs: LegForm[], r: ReadPosition): { legs: LegForm[]; mode: ApplyMode; index: number } {
  const read = legFromRead(r);
  const index = r.positionId ? legs.findIndex((l) => l.brokerPositionId.replace(/\s/g, "") === r.positionId) : -1;
  if (index < 0) return { legs: [...legs, read], mode: "add", index: legs.length };

  const old = legs[index];
  // Values read from the screenshot win; empty ones keep what was typed before.
  const merged = Object.fromEntries(
    (Object.keys(old) as (keyof LegForm)[]).map((k) => [k, read[k] !== "" ? read[k] : old[k]]),
  ) as LegForm;
  return {
    legs: legs.map((l, i) => (i === index ? merged : l)),
    mode: r.closed && !old.closedAt ? "close" : "update",
    index,
  };
}

/** A saved trade as the import screen needs it: form values plus a short label. */
export type ImportTrade = {
  id: number;
  instrumentId: number;
  brokerId: number | null;
  direction: Direction;
  rating: number | null;
  description: string | null;
  tagIds: number[];
  screenshots: { id: string }[];
  legs: LegForm[];
  symbol: string;
  openedAt: string;
  closedAt: string | null;
};

export type ImportResult =
  | { error: string }
  | {
      read: ReadPosition;
      /** Instrument on the list matching the screenshot's symbol, or null. */
      instrumentId: number | null;
      /** Broker named like XTB, if there is one. */
      brokerId: number | null;
      /** Trade that already has this position number. */
      existing: ImportTrade | null;
      /** Trades the screenshot could be an add-on to: the one asked for, then open trades on the same instrument and side. */
      candidates: ImportTrade[];
    };
