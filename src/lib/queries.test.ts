import { beforeEach, describe, expect, it } from "vitest";
import { openDb, type DB } from "@/db";
import { instruments, tagGroups, tags, trades, tradeTags } from "@/db/schema";
import { parseFilter } from "./filters";
import { listTagGroups, listTrades, summarize, tagScoreTimeline } from "./queries";

let db: DB;
let ids: Record<string, number>;

beforeEach(() => {
  db = openDb(":memory:");
  const eur = db.insert(instruments).values({ symbol: "EURUSD", type: "forex", pipSize: 0.0001 }).returning().get();
  const dax = db.insert(instruments).values({ symbol: "DE40", type: "index", pipSize: 1 }).returning().get();
  const setup = db.insert(tagGroups).values({ name: "Setup" }).returning().get();
  const breakout = db.insert(tags).values({ name: "Breakout", groupId: setup.id, points: 2 }).returning().get();
  const pullback = db.insert(tags).values({ name: "Pullback", groupId: setup.id }).returning().get();
  const fomo = db.insert(tags).values({ name: "FOMO", points: -3 }).returning().get();

  const t1 = db.insert(trades).values({
    instrumentId: eur.id, direction: "long", openedAt: "2026-12-01T09:00",
    entryPrice: 1.05, exitPrice: 1.052, size: 1, profit: 800, rating: 5,
  }).returning().get();
  const t2 = db.insert(trades).values({
    instrumentId: dax.id, direction: "short", openedAt: "2026-12-02T15:30",
    entryPrice: 18000, exitPrice: 18030, size: 0.5, profit: -600, rating: 2,
  }).returning().get();
  const t3 = db.insert(trades).values({
    instrumentId: eur.id, direction: "short", openedAt: "2026-12-03T10:00",
    entryPrice: 1.06, exitPrice: 1.059, size: 1, profit: 400,
  }).returning().get();
  db.insert(tradeTags).values([
    { tradeId: t1.id, tagId: breakout.id },
    { tradeId: t2.id, tagId: breakout.id },
    { tradeId: t2.id, tagId: fomo.id },
    { tradeId: t3.id, tagId: pullback.id },
  ]).run();
  ids = { eur: eur.id, dax: dax.id, breakout: breakout.id, pullback: pullback.id, fomo: fomo.id, t1: t1.id, t2: t2.id, t3: t3.id };
});

const run = (params: Record<string, string | string[]>) => listTrades(db, parseFilter(params));

describe("listTrades", () => {
  it("returns newest first with pips and tags", () => {
    const rows = run({});
    expect(rows.map((r) => r.id)).toEqual([ids.t3, ids.t2, ids.t1]);
    expect(rows[0].pips).toBe(10);
    expect(rows[1].pips).toBe(-30);
    expect(rows[1].tags.map((t) => t.name)).toEqual(["Breakout", "FOMO"]);
  });

  it("filters by all selected tags", () => {
    const rows = run({ tag: [String(ids.breakout), String(ids.fomo)] });
    expect(rows.map((r) => r.id)).toEqual([ids.t2]);
  });

  it("filters by any selected tag", () => {
    const rows = run({ tag: `${ids.fomo},${ids.pullback}`, tagMode: "any" });
    expect(rows.map((r) => r.id)).toEqual([ids.t3, ids.t2]);
  });

  it("filters by instrument, result, dates and rating", () => {
    expect(run({ instrument: String(ids.eur) }).length).toBe(2);
    expect(run({ result: "loss" }).map((r) => r.id)).toEqual([ids.t2]);
    expect(run({ from: "2026-12-02", to: "2026-12-02" }).map((r) => r.id)).toEqual([ids.t2]);
    expect(run({ minRating: "4" }).map((r) => r.id)).toEqual([ids.t1]);
  });
});

describe("summarize", () => {
  it("adds up results", () => {
    const s = summarize(run({}));
    expect(s).toMatchObject({ count: 3, totalProfit: 600, wins: 2, losses: 1, totalPips: 0 });
    expect(s.winRate).toBeCloseTo(2 / 3);
    expect(s.avgRating).toBe(3.5);
    // Tag scores: t1 = +2, t2 = 2 - 3 = -1, t3 = 0.
    expect(s.avgTagScore).toBe(0.3);
  });
});

describe("tag score", () => {
  it("sums the points of a trade's tags", () => {
    const byId = new Map(run({}).map((r) => [r.id, r.tagScore]));
    expect(byId.get(ids.t1)).toBe(2);
    expect(byId.get(ids.t2)).toBe(-1);
    expect(byId.get(ids.t3)).toBe(0);
  });

  it("builds a timeline oldest first with a running average", () => {
    const line = tagScoreTimeline(run({}), 2);
    expect(line.map((p) => p.score)).toEqual([2, -1, 0]);
    expect(line.map((p) => p.average)).toEqual([2, 0.5, -0.5]);
  });
});

describe("listTagGroups", () => {
  it("puts ungrouped tags last", () => {
    const groups = listTagGroups(db);
    expect(groups.map((g) => g.name)).toEqual(["Setup", "Bez grupy"]);
    expect(groups[0].tags.find((t) => t.name === "Breakout")?.tradeCount).toBe(2);
  });
});

describe("import lookups", () => {
  it("finds the trade of a position number and open trades for an add-on", async () => {
    const { tradeLegs } = await import("@/db/schema");
    const { openTradeIds, tradeIdForPosition } = await import("./queries");
    const open = db.insert(trades).values({
      instrumentId: ids.eur, direction: "long", openedAt: "2026-12-05T09:00", entryPrice: 1.05, size: 1,
    }).returning().get();
    db.insert(tradeLegs).values({ tradeId: open.id, openedAt: "2026-12-05T09:00", entryPrice: 1.05, size: 1, brokerPositionId: "123" }).run();
    expect(tradeIdForPosition(db, "123")).toBe(open.id);
    expect(tradeIdForPosition(db, "456")).toBeNull();
    // Fixture trades have no close time, so t1 counts as open too; newest first.
    expect(openTradeIds(db, ids.eur, "long")).toEqual([open.id, ids.t1]);
    expect(openTradeIds(db, ids.dax, "long")).toEqual([]);
  });
});
