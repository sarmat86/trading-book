import { describe, expect, it } from "vitest";
import { calcPips, defaultPipSize } from "./pips";

describe("calcPips", () => {
  it("counts a long winner as positive", () => {
    expect(calcPips("long", 1.085, 1.087, 0.0001)).toBe(20);
  });
  it("counts a short winner as positive", () => {
    expect(calcPips("short", 1.087, 1.085, 0.0001)).toBe(20);
  });
  it("counts a losing short as negative", () => {
    expect(calcPips("short", 150.2, 150.55, 0.01)).toBe(-35);
  });
  it("handles index points", () => {
    expect(calcPips("long", 18000, 17975.5, 1)).toBe(-24.5);
  });
  it("is null without an exit price", () => {
    expect(calcPips("long", 1.1, null, 0.0001)).toBeNull();
  });
});

describe("defaultPipSize", () => {
  it("uses 0.01 for JPY pairs", () => {
    expect(defaultPipSize("forex", "USDJPY")).toBe(0.01);
    expect(defaultPipSize("forex", "EURUSD")).toBe(0.0001);
  });
});
