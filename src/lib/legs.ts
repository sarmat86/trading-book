/** One part of a trade: an entry with its own (optional) close and profit. */
export type Leg = {
  openedAt: string;
  closedAt: string | null;
  entryPrice: number;
  exitPrice: number | null;
  size: number;
  profit: number | null;
  /** Position number at the broker. */
  brokerPositionId: string | null;
};

export type LegTotals = {
  /** First entry. */
  openedAt: string;
  /** Last close, only once every part is closed. */
  closedAt: string | null;
  /** Average entry price weighted by size. */
  entryPrice: number;
  /** Average exit price weighted by size, only once every part has an exit price. */
  exitPrice: number | null;
  size: number;
  /** Sum of the parts' profits, or null while no part has one. */
  profit: number | null;
};

const round = (n: number, digits = 10) => Number(n.toFixed(digits));

/** Whole-trade values from its parts. `legs` must not be empty. */
export function legTotals(legs: Leg[]): LegTotals {
  if (legs.length === 0) throw new Error("A trade needs at least one part.");
  const size = legs.reduce((s, l) => s + l.size, 0);
  const weighted = (price: (l: Leg) => number) => legs.reduce((s, l) => s + price(l) * l.size, 0) / size;

  const allExited = legs.every((l) => l.exitPrice != null);
  const allClosed = legs.every((l) => l.closedAt != null);
  const profits = legs.map((l) => l.profit).filter((n): n is number => n != null);

  return {
    openedAt: legs.map((l) => l.openedAt).sort()[0],
    closedAt: allClosed ? legs.map((l) => l.closedAt!).sort().at(-1)! : null,
    entryPrice: round(weighted((l) => l.entryPrice)),
    exitPrice: allExited ? round(weighted((l) => l.exitPrice!)) : null,
    size: round(size),
    profit: profits.length ? Math.round(profits.reduce((s, n) => s + n, 0) * 100) / 100 : null,
  };
}
