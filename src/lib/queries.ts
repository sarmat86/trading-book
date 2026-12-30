import { and, asc, desc, eq, gt, gte, inArray, lt, lte, sql, type SQL } from "drizzle-orm";
import type { DB } from "@/db";
import {
  brokers,
  instruments,
  screenshots,
  settings,
  tagGroups,
  tags,
  thoughtImages,
  thoughts,
  thoughtTagLinks,
  thoughtTags,
  trades,
  tradeLegs,
  tradeTags,
} from "@/db/schema";
import type { TradeFilter } from "./filters";
import { calcPips } from "./pips";
import type { Thought } from "./thoughts";

export const DEFAULT_CURRENCY = "PLN";

export function getCurrency(db: DB): string {
  const row = db.select().from(settings).where(eq(settings.key, "currency")).get();
  return row?.value ?? DEFAULT_CURRENCY;
}

export function listBrokers(db: DB, opts: { includeArchived?: boolean } = {}) {
  const usage = sql<number>`(select count(*) from ${trades} where ${trades.brokerId} = ${brokers.id})`;
  return db
    .select({
      id: brokers.id,
      name: brokers.name,
      notes: brokers.notes,
      archived: brokers.archived,
      tradeCount: usage.mapWith(Number),
    })
    .from(brokers)
    .where(opts.includeArchived ? undefined : eq(brokers.archived, false))
    .orderBy(asc(brokers.archived), asc(brokers.name))
    .all();
}

export function listInstruments(db: DB, opts: { includeArchived?: boolean } = {}) {
  const usage = sql<number>`(select count(*) from ${trades} where ${trades.instrumentId} = ${instruments.id})`;
  return db
    .select({
      id: instruments.id,
      symbol: instruments.symbol,
      name: instruments.name,
      type: instruments.type,
      contractKind: instruments.contractKind,
      pipSize: instruments.pipSize,
      notes: instruments.notes,
      archived: instruments.archived,
      tradeCount: usage.mapWith(Number),
    })
    .from(instruments)
    .where(opts.includeArchived ? undefined : eq(instruments.archived, false))
    .orderBy(asc(instruments.archived), asc(instruments.symbol))
    .all();
}

export type TagRow = {
  id: number;
  name: string;
  color: string;
  points: number;
  groupId: number | null;
  archived: boolean;
  tradeCount: number;
};
export type TagGroupWithTags = { id: number | null; name: string; position: number; tags: TagRow[] };

/** Tag groups in display order, plus a final "Bez grupy" group for ungrouped tags. */
export function listTagGroups(db: DB, opts: { includeArchived?: boolean } = {}): TagGroupWithTags[] {
  const groups = db.select().from(tagGroups).orderBy(asc(tagGroups.position), asc(tagGroups.name)).all();
  const usage = sql<number>`(select count(*) from ${tradeTags} where ${tradeTags.tagId} = ${tags.id})`;
  const tagRows: TagRow[] = db
    .select({
      id: tags.id,
      name: tags.name,
      color: tags.color,
      points: tags.points,
      groupId: tags.groupId,
      archived: tags.archived,
      tradeCount: usage.mapWith(Number),
    })
    .from(tags)
    .where(opts.includeArchived ? undefined : eq(tags.archived, false))
    .orderBy(asc(tags.archived), asc(tags.name))
    .all();
  const result: TagGroupWithTags[] = groups.map((g) => ({
    id: g.id,
    name: g.name,
    position: g.position,
    tags: tagRows.filter((t) => t.groupId === g.id),
  }));
  const ungrouped = tagRows.filter((t) => t.groupId === null);
  if (ungrouped.length > 0 || groups.length === 0) {
    result.push({ id: null, name: "Bez grupy", position: Number.MAX_SAFE_INTEGER, tags: ungrouped });
  }
  return result;
}

function filterConditions(f: TradeFilter): SQL[] {
  const c: SQL[] = [];
  if (f.instrumentId) c.push(eq(trades.instrumentId, f.instrumentId));
  if (f.direction) c.push(eq(trades.direction, f.direction));
  if (f.result === "win") c.push(gt(trades.profit, 0));
  if (f.result === "loss") c.push(lt(trades.profit, 0));
  if (f.from) c.push(gte(trades.openedAt, f.from));
  // openedAt is "YYYY-MM-DDTHH:mm", so anything on the "to" day sorts below "YYYY-MM-DDU".
  if (f.to) c.push(lte(trades.openedAt, `${f.to}U`));
  if (f.minRating) c.push(gte(trades.rating, f.minRating));
  if (f.tagIds.length > 0) {
    c.push(sql`${trades.id} in (${tagMatchSubquery(f.tagIds, f.tagMode)})`);
  }
  return c;
}

function tagMatchSubquery(tagIds: number[], mode: "all" | "any") {
  const ids = sql.join(
    tagIds.map((id) => sql`${id}`),
    sql`, `,
  );
  return mode === "any"
    ? sql`select ${tradeTags.tradeId} from ${tradeTags} where ${tradeTags.tagId} in (${ids})`
    : sql`select ${tradeTags.tradeId} from ${tradeTags} where ${tradeTags.tagId} in (${ids}) group by ${tradeTags.tradeId} having count(distinct ${tradeTags.tagId}) = ${tagIds.length}`;
}

export type TradeListItem = Awaited<ReturnType<typeof listTrades>>[number];

export function listTrades(db: DB, filter: TradeFilter) {
  const conds = filterConditions(filter);
  const rows = db
    .select({
      id: trades.id,
      direction: trades.direction,
      openedAt: trades.openedAt,
      closedAt: trades.closedAt,
      entryPrice: trades.entryPrice,
      exitPrice: trades.exitPrice,
      size: trades.size,
      profit: trades.profit,
      rating: trades.rating,
      description: trades.description,
      instrumentId: instruments.id,
      symbol: instruments.symbol,
      pipSize: instruments.pipSize,
      screenshotCount: sql<number>`(select count(*) from ${screenshots} where ${screenshots.tradeId} = ${trades.id})`.mapWith(Number),
    })
    .from(trades)
    .innerJoin(instruments, eq(trades.instrumentId, instruments.id))
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(desc(trades.openedAt), desc(trades.id))
    .all();

  const tagsByTrade = tagsForTrades(db, rows.map((r) => r.id));
  const legsByTrade = legsForTrades(db, rows.map((r) => r.id));
  return rows.map((r) => {
    const tradeTagList = tagsByTrade.get(r.id) ?? [];
    return {
      ...r,
      pips: calcPips(r.direction, r.entryPrice, r.exitPrice, r.pipSize),
      tags: tradeTagList,
      tagScore: tagScore(tradeTagList),
      legs: (legsByTrade.get(r.id) ?? []).map((l) => ({ ...l, pips: calcPips(r.direction, l.entryPrice, l.exitPrice, r.pipSize) })),
    };
  });
}

export type TradeLeg = typeof tradeLegs.$inferSelect;

/** Parts of each trade, in the order they were entered. */
function legsForTrades(db: DB, tradeIds: number[]) {
  const map = new Map<number, TradeLeg[]>();
  if (tradeIds.length === 0) return map;
  const rows = db
    .select()
    .from(tradeLegs)
    .where(inArray(tradeLegs.tradeId, tradeIds))
    .orderBy(asc(tradeLegs.position), asc(tradeLegs.id))
    .all();
  for (const leg of rows) {
    const arr = map.get(leg.tradeId) ?? [];
    arr.push(leg);
    map.set(leg.tradeId, arr);
  }
  return map;
}

export type TradeTag = { id: number; name: string; color: string; points: number };

/** A trade's tag score: the sum of its tags' points. */
export function tagScore(list: Pick<TradeTag, "points">[]): number {
  return list.reduce((sum, t) => sum + t.points, 0);
}

function tagsForTrades(db: DB, tradeIds: number[]) {
  const map = new Map<number, TradeTag[]>();
  if (tradeIds.length === 0) return map;
  const rows = db
    .select({ tradeId: tradeTags.tradeId, id: tags.id, name: tags.name, color: tags.color, points: tags.points })
    .from(tradeTags)
    .innerJoin(tags, eq(tradeTags.tagId, tags.id))
    .leftJoin(tagGroups, eq(tags.groupId, tagGroups.id))
    .where(inArray(tradeTags.tradeId, tradeIds))
    .orderBy(asc(sql`coalesce(${tagGroups.position}, 1e9)`), asc(tags.name))
    .all();
  for (const { tradeId, ...tag } of rows) {
    const arr = map.get(tradeId) ?? [];
    arr.push(tag);
    map.set(tradeId, arr);
  }
  return map;
}

export type TradeSummary = {
  count: number;
  totalProfit: number;
  wins: number;
  losses: number;
  /** Share of winning trades among trades with a non-zero result, 0–1, or null. */
  winRate: number | null;
  totalPips: number;
  avgRating: number | null;
  /** Average tag score of trades that have at least one tag, or null. */
  avgTagScore: number | null;
};

export function summarize(
  rows: (Pick<TradeListItem, "profit" | "pips" | "rating" | "tagScore"> & { tags: unknown[] })[],
): TradeSummary {
  let totalProfit = 0, wins = 0, losses = 0, totalPips = 0, ratingSum = 0, rated = 0, scoreSum = 0, scored = 0;
  for (const r of rows) {
    if (r.tags.length > 0) {
      scoreSum += r.tagScore;
      scored++;
    }
    if (r.profit != null) {
      totalProfit += r.profit;
      if (r.profit > 0) wins++;
      else if (r.profit < 0) losses++;
    }
    if (r.pips != null) totalPips += r.pips;
    if (r.rating != null) {
      ratingSum += r.rating;
      rated++;
    }
  }
  return {
    count: rows.length,
    totalProfit: Math.round(totalProfit * 100) / 100,
    wins,
    losses,
    winRate: wins + losses > 0 ? wins / (wins + losses) : null,
    totalPips: Math.round(totalPips * 10) / 10,
    avgRating: rated > 0 ? ratingSum / rated : null,
    avgTagScore: scored > 0 ? Math.round((scoreSum / scored) * 10) / 10 : null,
  };
}

export function getTrade(db: DB, id: number) {
  const row = db
    .select({ trade: trades, instrument: instruments, broker: { id: brokers.id, name: brokers.name } })
    .from(trades)
    .innerJoin(instruments, eq(trades.instrumentId, instruments.id))
    .leftJoin(brokers, eq(trades.brokerId, brokers.id))
    .where(eq(trades.id, id))
    .get();
  if (!row) return null;
  const shots = db
    .select()
    .from(screenshots)
    .where(eq(screenshots.tradeId, id))
    .orderBy(asc(screenshots.position), asc(screenshots.createdAt))
    .all();
  const tagList = tagsForTrades(db, [id]).get(id) ?? [];
  return {
    ...row.trade,
    instrument: row.instrument,
    broker: row.broker,
    pips: calcPips(row.trade.direction, row.trade.entryPrice, row.trade.exitPrice, row.instrument.pipSize),
    tags: tagList,
    tagScore: tagScore(tagList),
    legs: (legsForTrades(db, [id]).get(id) ?? []).map((l) => ({
      ...l,
      pips: calcPips(row.trade.direction, l.entryPrice, l.exitPrice, row.instrument.pipSize),
    })),
    screenshots: shots,
  };
}

export type TagScorePoint = { id: number; openedAt: string; score: number; average: number };

/**
 * Tag scores of tagged trades, oldest first, each with the running average
 * of the last `window` trades so the trend is easy to read.
 */
export function tagScoreTimeline(
  rows: { id: number; openedAt: string; tagScore: number; tags: unknown[] }[],
  window = 10,
): TagScorePoint[] {
  const tagged = rows
    .filter((r) => r.tags.length > 0)
    .sort((a, b) => a.openedAt.localeCompare(b.openedAt) || a.id - b.id);
  return tagged.map((r, i) => {
    const recent = tagged.slice(Math.max(0, i - window + 1), i + 1);
    const average = recent.reduce((s, x) => s + x.tagScore, 0) / recent.length;
    return { id: r.id, openedAt: r.openedAt, score: r.tagScore, average: Math.round(average * 10) / 10 };
  });
}

/** The trade that already has a part with this broker position number. */
export function tradeIdForPosition(db: DB, positionId: string): number | null {
  const row = db
    .select({ tradeId: tradeLegs.tradeId })
    .from(tradeLegs)
    .where(eq(tradeLegs.brokerPositionId, positionId))
    .get();
  return row?.tradeId ?? null;
}

/** Still-open trades on this instrument and side, newest first: where an add-on most likely belongs. */
export function openTradeIds(db: DB, instrumentId: number, direction: "long" | "short", limit = 5): number[] {
  return db
    .select({ id: trades.id })
    .from(trades)
    .where(and(eq(trades.instrumentId, instrumentId), eq(trades.direction, direction), sql`${trades.closedAt} is null`))
    .orderBy(desc(trades.openedAt), desc(trades.id))
    .limit(limit)
    .all()
    .map((r) => r.id);
}

/** All saved thoughts with their tags and images, newest first. */
export function listThoughts(db: DB): Thought[] {
  const rows = db.select().from(thoughts).orderBy(desc(thoughts.createdAt), desc(thoughts.id)).all();
  const tagRows = db
    .select({ thoughtId: thoughtTagLinks.thoughtId, id: thoughtTags.id, name: thoughtTags.name, color: thoughtTags.color })
    .from(thoughtTagLinks)
    .innerJoin(thoughtTags, eq(thoughtTagLinks.tagId, thoughtTags.id))
    .orderBy(asc(thoughtTags.name))
    .all();
  const images = db
    .select({ id: thoughtImages.id, thoughtId: thoughtImages.thoughtId })
    .from(thoughtImages)
    .orderBy(asc(thoughtImages.position))
    .all();
  const tagsOf = Map.groupBy(tagRows, (t) => t.thoughtId);
  const imagesOf = Map.groupBy(images, (i) => i.thoughtId);
  return rows.map((r) => ({
    id: r.id,
    url: r.url,
    author: r.author,
    handle: r.handle,
    postedOn: r.postedOn,
    text: r.text,
    comment: r.comment,
    starred: r.starred,
    lastReviewedAt: r.lastReviewedAt,
    tags: (tagsOf.get(r.id) ?? []).map(({ id, name, color }) => ({ id, name, color })),
    imageIds: (imagesOf.get(r.id) ?? []).map((i) => i.id),
  }));
}

export type ThoughtTagRow = { id: number; name: string; color: string; thoughtCount: number };

export function listThoughtTags(db: DB): ThoughtTagRow[] {
  const usage = sql<number>`(select count(*) from ${thoughtTagLinks} where ${thoughtTagLinks.tagId} = ${thoughtTags.id})`;
  return db
    .select({ id: thoughtTags.id, name: thoughtTags.name, color: thoughtTags.color, thoughtCount: usage.mapWith(Number) })
    .from(thoughtTags)
    .orderBy(asc(thoughtTags.name))
    .all();
}

/** The thought already saved from this X post. */
export function thoughtIdForPost(db: DB, xPostId: string): number | null {
  return db.select({ id: thoughts.id }).from(thoughts).where(eq(thoughts.xPostId, xPostId)).get()?.id ?? null;
}
