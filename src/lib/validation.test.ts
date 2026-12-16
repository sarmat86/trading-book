import { describe, expect, it } from "vitest";
import { parseDecimal, parseInstrumentForm, parseTagPoints, parseTradeForm } from "./validation";

const form = (entries: Record<string, string | string[]>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(entries)) for (const x of [v].flat()) fd.append(k, x);
  return fd;
};

describe("parseDecimal", () => {
  it("accepts a Polish comma", () => expect(parseDecimal("1,0852")).toBe(1.0852));
  it("treats empty as null", () => expect(parseDecimal("")).toBeNull());
  it("rejects text", () => expect(parseDecimal("abc")).toBe("invalid"));
});

describe("parseTradeForm", () => {
  const leg = {
    openedAt: "2026-12-15T09:30", closedAt: "2026-12-15T11:00",
    entryPrice: "1.0850", exitPrice: "1.0870", size: "0,5", profit: "-123,45",
    swap: "", commission: "-1,5", stopLoss: "1.0800", takeProfit: "", brokerPositionId: " 3011813162 ",
  };
  const valid = {
    instrumentId: "1", direction: "long", rating: "4", description: "  Wybicie  ", tagIds: ["2", "3", "2"],
    legs: JSON.stringify([leg]),
  };

  it("parses a full trade", () => {
    const r = parseTradeForm(form(valid));
    expect(r).toEqual({
      ok: true,
      data: {
        instrumentId: 1, direction: "long", rating: 4, description: "Wybicie", tagIds: [2, 3],
        legs: [{
          openedAt: "2026-12-15T09:30", closedAt: "2026-12-15T11:00",
          entryPrice: 1.085, exitPrice: 1.087, size: 0.5, profit: -123.45,
          swap: null, commission: -1.5, stopLoss: 1.08, takeProfit: null, brokerPositionId: "3011813162",
        }],
      },
    });
  });

  it("allows an open part without exit and profit, and no rating", () => {
    const open = { ...leg, closedAt: "", exitPrice: "", profit: "", brokerPositionId: "" };
    const r = parseTradeForm(form({ ...valid, rating: "", legs: JSON.stringify([leg, open]) }));
    expect(r.ok && r.data.legs[1]).toMatchObject({ closedAt: null, exitPrice: null, profit: null });
  });

  it("reports missing and invalid fields per part", () => {
    const bad = { ...leg, entryPrice: "", closedAt: "2026-12-14T10:00", brokerPositionId: "" };
    const r = parseTradeForm(form({ ...valid, instrumentId: "", rating: "7", legs: JSON.stringify([leg, bad]) }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(["instrumentId", "legs.1.closedAt", "legs.1.entryPrice", "rating"]);
  });

  it("rejects the same broker position twice in one trade", () => {
    const r = parseTradeForm(form({ ...valid, legs: JSON.stringify([leg, leg]) }));
    expect(!r.ok && Object.keys(r.errors)).toEqual(["legs.1.brokerPositionId"]);
  });

  it("needs at least one part", () => {
    const r = parseTradeForm(form({ ...valid, legs: "[]" }));
    expect(!r.ok && r.errors.legs).toBeTruthy();
  });
});

describe("parseInstrumentForm", () => {
  it("upper-cases the symbol", () => {
    const r = parseInstrumentForm(form({ symbol: "eurusd", type: "forex", contractKind: "cfd", pipSize: "0,0001" }));
    expect(r).toMatchObject({ ok: true, data: { symbol: "EURUSD", pipSize: 0.0001 } });
  });
  it("keeps the contract kind apart from the type", () => {
    const r = parseInstrumentForm(form({ symbol: "DE40", type: "index", contractKind: "cfd", pipSize: "1" }));
    expect(r).toMatchObject({ ok: true, data: { type: "index", contractKind: "cfd" } });
  });
  it("rejects an unknown contract kind", () => {
    const r = parseInstrumentForm(form({ symbol: "DE40", type: "index", contractKind: "futures", pipSize: "1" }));
    expect(r.ok).toBe(false);
  });
});

describe("parseTagPoints", () => {
  it("reads whole numbers with a sign and treats empty as zero", () => {
    expect(parseTagPoints("")).toBe(0);
    expect(parseTagPoints("-3")).toBe(-3);
    expect(parseTagPoints("+2")).toBe(2);
    expect(parseTagPoints("−5")).toBe(-5);
  });
  it("rejects fractions, text and values out of range", () => {
    expect(parseTagPoints("1,5")).toBe("invalid");
    expect(parseTagPoints("abc")).toBe("invalid");
    expect(parseTagPoints("101")).toBe("invalid");
  });
});
