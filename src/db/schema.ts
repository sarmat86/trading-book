import { sql } from "drizzle-orm";
import {
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

const timestamp = (name: string) =>
  text(name)
    .notNull()
    .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`);

export const INSTRUMENT_TYPES = [
  "forex",
  "index",
  "stock",
  "commodity",
  "crypto",
  "other",
] as const;
export type InstrumentType = (typeof INSTRUMENT_TYPES)[number];

// How the instrument is traded: a CFD on the underlying, or the asset itself.
export const CONTRACT_KINDS = ["cfd", "spot"] as const;
export type ContractKind = (typeof CONTRACT_KINDS)[number];

export const instruments = sqliteTable("instruments", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  symbol: text("symbol").notNull().unique(),
  name: text("name"),
  type: text("type", { enum: INSTRUMENT_TYPES }).notNull().default("other"),
  contractKind: text("contract_kind", { enum: CONTRACT_KINDS }).notNull().default("cfd"),
  // Price change that counts as one pip, e.g. 0.0001 for EURUSD, 1 for an index.
  pipSize: real("pip_size").notNull().default(0.0001),
  notes: text("notes"),
  archived: integer("archived", { mode: "boolean" }).notNull().default(false),
  createdAt: timestamp("created_at"),
});

export const brokers = sqliteTable("brokers", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull().unique(),
  notes: text("notes"),
  archived: integer("archived", { mode: "boolean" }).notNull().default(false),
  createdAt: timestamp("created_at"),
});

export const tagGroups = sqliteTable("tag_groups", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull().unique(),
  position: integer("position").notNull().default(0),
  createdAt: timestamp("created_at"),
});

export const tags = sqliteTable(
  "tags",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    groupId: integer("group_id").references(() => tagGroups.id, {
      onDelete: "set null",
    }),
    name: text("name").notNull(),
    color: text("color").notNull().default("#64748b"),
    // Score the tag adds to a trade: negative for mistakes, positive for good habits.
    points: integer("points").notNull().default(0),
    archived: integer("archived", { mode: "boolean" }).notNull().default(false),
    createdAt: timestamp("created_at"),
  },
  (t) => [uniqueIndex("tags_group_name_unique").on(t.groupId, t.name)],
);

export const DIRECTIONS = ["long", "short"] as const;
export type Direction = (typeof DIRECTIONS)[number];

export const TRADE_SOURCES = ["manual", "xtb_import"] as const;

export const trades = sqliteTable("trades", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  instrumentId: integer("instrument_id")
    .notNull()
    .references(() => instruments.id),
  brokerId: integer("broker_id").references(() => brokers.id, { onDelete: "set null" }),
  direction: text("direction", { enum: DIRECTIONS }).notNull(),
  // Local date-time as typed in the form: "YYYY-MM-DDTHH:mm".
  openedAt: text("opened_at").notNull(),
  closedAt: text("closed_at"),
  entryPrice: real("entry_price").notNull(),
  exitPrice: real("exit_price"),
  size: real("size").notNull(),
  // Net result in the account currency, entered by hand.
  profit: real("profit"),
  rating: integer("rating"),
  description: text("description"),
  source: text("source", { enum: TRADE_SOURCES }).notNull().default("manual"),
  // Position id at the broker, used later to skip duplicates on import.
  brokerPositionId: text("broker_position_id").unique(),
  createdAt: timestamp("created_at"),
  updatedAt: timestamp("updated_at").$onUpdate(() => new Date().toISOString()),
});

// One part of a trade: an entry (first one or an add-on) with its own close.
// A partial close is a part split off with its own size, close and profit.
// The trade's own price, size, time and profit columns are recomputed from
// its parts on every save, so lists and filters read them directly.
export const tradeLegs = sqliteTable("trade_legs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  tradeId: integer("trade_id")
    .notNull()
    .references(() => trades.id, { onDelete: "cascade" }),
  position: integer("position").notNull().default(0),
  openedAt: text("opened_at").notNull(),
  closedAt: text("closed_at"),
  entryPrice: real("entry_price").notNull(),
  exitPrice: real("exit_price"),
  size: real("size").notNull(),
  profit: real("profit"),
  // Position number at the broker (XTB), so a part is never entered twice.
  brokerPositionId: text("broker_position_id").unique(),
});

export const tradeTags = sqliteTable(
  "trade_tags",
  {
    tradeId: integer("trade_id")
      .notNull()
      .references(() => trades.id, { onDelete: "cascade" }),
    tagId: integer("tag_id")
      .notNull()
      .references(() => tags.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.tradeId, t.tagId] })],
);

export const screenshots = sqliteTable("screenshots", {
  id: text("id").primaryKey(),
  tradeId: integer("trade_id")
    .notNull()
    .references(() => trades.id, { onDelete: "cascade" }),
  fileName: text("file_name").notNull(),
  mimeType: text("mime_type").notNull(),
  caption: text("caption"),
  position: integer("position").notNull().default(0),
  createdAt: timestamp("created_at"),
});

// Trading thoughts saved from X (Twitter), re-read before a trade. The text is
// a local copy, so it stays even when the post is deleted.
export const thoughts = sqliteTable("thoughts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  // Number of the post on X, so the same post is never saved twice.
  xPostId: text("x_post_id").unique(),
  url: text("url"),
  author: text("author"),
  // Without the "@".
  handle: text("handle"),
  // "YYYY-MM-DD": X's embed data has no time of day.
  postedOn: text("posted_on"),
  text: text("text").notNull().default(""),
  comment: text("comment"),
  starred: integer("starred", { mode: "boolean" }).notNull().default(false),
  // Last time it was shown in a pre-trade review.
  lastReviewedAt: text("last_reviewed_at"),
  createdAt: timestamp("created_at"),
  updatedAt: timestamp("updated_at").$onUpdate(() => new Date().toISOString()),
});

// Topics of thoughts. Kept apart from trade tags on purpose.
export const thoughtTags = sqliteTable("thought_tags", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull().unique(),
  color: text("color").notNull().default("#64748b"),
  createdAt: timestamp("created_at"),
});

export const thoughtTagLinks = sqliteTable(
  "thought_tag_links",
  {
    thoughtId: integer("thought_id")
      .notNull()
      .references(() => thoughts.id, { onDelete: "cascade" }),
    tagId: integer("tag_id")
      .notNull()
      .references(() => thoughtTags.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.thoughtId, t.tagId] })],
);

export const thoughtImages = sqliteTable("thought_images", {
  id: text("id").primaryKey(),
  thoughtId: integer("thought_id")
    .notNull()
    .references(() => thoughts.id, { onDelete: "cascade" }),
  fileName: text("file_name").notNull(),
  mimeType: text("mime_type").notNull(),
  position: integer("position").notNull().default(0),
  createdAt: timestamp("created_at"),
});

export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});
