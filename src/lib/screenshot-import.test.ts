import { describe, expect, it } from "vitest";
import { applyToLegs, legFromRead, matchInstrument, normalizeRead, symbolKey } from "./screenshot-import";

// Values as Claude reads them from a closed XTB position screenshot.
const closedRaw = {
  positionId: "3014288995", symbol: "us500", instrumentType: "index", direction: "long", volume: 0.005,
  openPrice: 6978.5, openedAt: "2026-12-16T20:51", closePrice: 7095.0, closedAt: "2026-12-17 09:57",
  profit: 55.72, closed: true,
};

describe("normalizeRead", () => {
  it("keeps valid values and tidies times and symbols", () => {
    const r = normalizeRead(closedRaw);
    expect(r).toMatchObject({ symbol: "US500", direction: "long", closedAt: "2026-12-17T09:57", profit: 55.72, closed: true });
  });

  it("turns unusable values into null", () => {
    const r = normalizeRead({ positionId: "nr 301 524", direction: "buy", volume: -1, openPrice: "27 041,3", openedAt: "17.12" });
    expect(r).toMatchObject({ positionId: "301524", direction: null, volume: null, openPrice: 27041.3, openedAt: null, closed: false });
  });

  it("survives a non-object answer", () => {
    expect(normalizeRead(null).symbol).toBeNull();
  });
});

describe("matchInstrument", () => {
  const list = [{ id: 1, symbol: "US100" }, { id: 2, symbol: "EURUSD" }];
  it("ignores broker suffixes and case", () => {
    expect(symbolKey("us100.cash")).toBe("US100");
    expect(matchInstrument("US100 CFD", list)?.id).toBe(1);
    expect(matchInstrument("eurusd", list)?.id).toBe(2);
    expect(matchInstrument("DE40", list)).toBeNull();
  });
});

describe("applyToLegs", () => {
  const open = { ...legFromRead(normalizeRead({ ...closedRaw, closed: false, closedAt: null, closePrice: null })) };

  it("closes the part with the same position number", () => {
    const res = applyToLegs([open], normalizeRead(closedRaw));
    expect(res.mode).toBe("close");
    expect(res.legs).toHaveLength(1);
    expect(res.legs[0]).toMatchObject({ closedAt: "2026-12-17T09:57", exitPrice: "7095", profit: "55.72" });
  });

  it("adds an unknown position as an add-on", () => {
    const res = applyToLegs([open], normalizeRead({ ...closedRaw, positionId: "999", closed: false, closedAt: null }));
    expect(res.mode).toBe("add");
    expect(res.legs).toHaveLength(2);
    expect(res.legs[1]).toMatchObject({ brokerPositionId: "999", closedAt: "", profit: "" });
  });

  it("keeps typed values the screenshot does not show", () => {
    const closed = { ...open, closedAt: "2026-12-17T09:57", exitPrice: "7095", profit: "50" };
    const res = applyToLegs([closed], normalizeRead({ ...closedRaw, profit: null }));
    expect(res.mode).toBe("update");
    expect(res.legs[0].profit).toBe("50");
  });
});
