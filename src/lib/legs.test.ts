import { describe, expect, it } from "vitest";
import { legTotals, type Leg } from "./legs";

const leg = (l: Partial<Leg>): Leg => ({
  openedAt: "2026-12-15T09:00", closedAt: null, entryPrice: 100, exitPrice: null, size: 1, profit: null,
  swap: null, commission: null, stopLoss: null, takeProfit: null, brokerPositionId: null, ...l,
});

describe("legTotals", () => {
  it("keeps a single part as it is", () => {
    const one = leg({ closedAt: "2026-12-15T10:00", exitPrice: 110, profit: 50 });
    expect(legTotals([one])).toEqual({
      openedAt: "2026-12-15T09:00", closedAt: "2026-12-15T10:00", entryPrice: 100, exitPrice: 110, size: 1, profit: 50,
    });
  });

  it("averages prices by size and sums size and profit", () => {
    const t = legTotals([
      leg({ entryPrice: 100, size: 1, closedAt: "2026-12-15T12:00", exitPrice: 120, profit: 200 }),
      leg({ openedAt: "2026-12-15T10:00", entryPrice: 106, size: 0.5, closedAt: "2026-12-15T11:00", exitPrice: 111, profit: 25.5 }),
    ]);
    expect(t).toEqual({
      openedAt: "2026-12-15T09:00", closedAt: "2026-12-15T12:00",
      entryPrice: 102, exitPrice: 117, size: 1.5, profit: 225.5,
    });
  });

  it("is still open while any part is open, but counts profit already taken", () => {
    const t = legTotals([
      leg({ size: 0.5, closedAt: "2026-12-15T10:00", exitPrice: 110, profit: 40 }),
      leg({ size: 0.5 }),
    ]);
    expect(t).toMatchObject({ closedAt: null, exitPrice: null, size: 1, profit: 40 });
  });

  it("counts swap and commission into the trade's result", () => {
    const t = legTotals([
      leg({ profit: 26.89, swap: -1.2, commission: -0.5 }),
      leg({ profit: -6.82 }),
    ]);
    expect(t.profit).toBe(18.37);
  });

  it("has no profit while no part has one", () => {
    expect(legTotals([leg({}), leg({})]).profit).toBeNull();
  });
});
