import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import * as schema from "./schema";

export type DB = BetterSQLite3Database<typeof schema>;

/** Folder with the database file and uploaded screenshots. Kept out of git. */
export const DATA_DIR = path.resolve(/*turbopackIgnore: true*/ process.env.DATA_DIR ?? "data");
export const UPLOADS_DIR = path.join(DATA_DIR, "uploads");

const MIGRATIONS_DIR = path.resolve(/*turbopackIgnore: true*/ "drizzle");

/** Opens (and migrates) a database. `file` may be ":memory:" for tests. */
export function openDb(file: string): DB {
  if (file !== ":memory:") fs.mkdirSync(path.dirname(file), { recursive: true });
  const sqlite = new Database(file);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: MIGRATIONS_DIR });
  return db;
}

const globalForDb = globalThis as unknown as { tradingBookDb?: DB; migrationsStamp?: number };

const JOURNAL = path.join(/*turbopackIgnore: true*/ MIGRATIONS_DIR, "meta", "_journal.json");
const journalStamp = () => fs.statSync(JOURNAL).mtimeMs;

/**
 * The app's database, created once per server process. When a new migration
 * appears while the dev server runs, it is applied on the next request, so
 * no restart is needed.
 */
export function getDb(): DB {
  if (!globalForDb.tradingBookDb) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    globalForDb.migrationsStamp = journalStamp();
    globalForDb.tradingBookDb = openDb(path.join(DATA_DIR, "trading-book.db"));
  } else if (process.env.NODE_ENV !== "production") {
    const stamp = journalStamp();
    if (stamp !== globalForDb.migrationsStamp) {
      migrate(globalForDb.tradingBookDb, { migrationsFolder: MIGRATIONS_DIR });
      globalForDb.migrationsStamp = stamp;
    }
  }
  return globalForDb.tradingBookDb;
}

/** Absolute path of an uploaded screenshot file. */
export function uploadPath(fileName: string) {
  return path.join(/*turbopackIgnore: true*/ UPLOADS_DIR, path.basename(fileName));
}
