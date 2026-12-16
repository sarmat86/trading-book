import type { Direction } from "@/db/schema";

/**
 * Result of a trade in pips: positive when the price moved in the trade's
 * favour. Returns null while the trade has no exit price.
 */
export function calcPips(
  direction: Direction,
  entryPrice: number,
  exitPrice: number | null | undefined,
  pipSize: number,
): number | null {
  if (exitPrice == null || !Number.isFinite(exitPrice) || !(pipSize > 0)) return null;
  const move = direction === "long" ? exitPrice - entryPrice : entryPrice - exitPrice;
  // Round away float noise such as 19.999999999 → 20.0.
  return Math.round((move / pipSize) * 10) / 10;
}

/** Suggested pip size for a new instrument, by type and symbol. */
export function defaultPipSize(type: string, symbol: string): number {
  switch (type) {
    case "forex":
      return /JPY/i.test(symbol) ? 0.01 : 0.0001;
    case "index":
      return 1;
    case "stock":
      return 0.01;
    case "commodity":
      return 0.01;
    case "crypto":
      return 1;
    default:
      return 0.0001;
  }
}
