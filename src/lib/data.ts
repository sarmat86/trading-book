import "server-only";
import { connection } from "next/server";
import { getDb } from "@/db";
import type { TradeFilter } from "./filters";
import * as q from "./queries";

// better-sqlite3 is synchronous, so each read first waits for a request:
// without it Next.js would bake the data into the prerendered page.

export async function getCurrency() {
  await connection();
  return q.getCurrency(getDb());
}

export async function listBrokers(opts?: { includeArchived?: boolean }) {
  await connection();
  return q.listBrokers(getDb(), opts);
}

export async function listInstruments(opts?: { includeArchived?: boolean }) {
  await connection();
  return q.listInstruments(getDb(), opts);
}

export async function listTagGroups(opts?: { includeArchived?: boolean }) {
  await connection();
  return q.listTagGroups(getDb(), opts);
}

export async function listTrades(filter: TradeFilter) {
  await connection();
  return q.listTrades(getDb(), filter);
}

export async function getTrade(id: number) {
  await connection();
  return q.getTrade(getDb(), id);
}

export async function listThoughts() {
  await connection();
  return q.listThoughts(getDb());
}

export async function listThoughtTags() {
  await connection();
  return q.listThoughtTags(getDb());
}
