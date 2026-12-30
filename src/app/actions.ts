"use server";

import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import { and, eq, inArray, isNull, max, ne, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb, uploadPath, UPLOADS_DIR } from "@/db";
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
import { legTotals } from "@/lib/legs";
import {
  getTrade,
  listInstruments,
  listThoughts,
  openTradeIds,
  thoughtIdForPost,
  tradeIdForPosition,
} from "@/lib/queries";
import { readPositionScreenshot, ReaderError } from "@/lib/read-screenshot";
import { matchInstrument, type ImportResult, type ImportTrade } from "@/lib/screenshot-import";
import { pickForReview, type Thought } from "@/lib/thoughts";
import { fetchXPost, parseXUrl, XPostError, type XPost } from "@/lib/x-post";
import {
  ALLOWED_IMAGE_TYPES,
  legToForm,
  MAX_SCREENSHOT_BYTES,
  MAX_TAG_POINTS,
  parseInstrumentForm,
  parseTagPoints,
  parseThoughtForm,
  parseTradeForm,
  type FieldErrors,
} from "@/lib/validation";

export type ActionState = { ok?: boolean; error?: string; errors?: FieldErrors } | null;

const str = (fd: FormData, key: string) => {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim() : "";
};
const id = (fd: FormData, key = "id") => {
  const n = Number(fd.get(key));
  return Number.isInteger(n) && n > 0 ? n : null;
};
const isUniqueError = (e: unknown) =>
  e instanceof Error && "code" in e && String((e as { code: unknown }).code).startsWith("SQLITE_CONSTRAINT_UNIQUE");

function revalidateAll() {
  revalidatePath("/", "layout");
}

// ---------- Instruments ----------

export async function saveInstrument(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = parseInstrumentForm(fd);
  if (!parsed.ok) return { errors: parsed.errors, error: Object.values(parsed.errors)[0] };
  const db = getDb();
  const instrumentId = id(fd);
  try {
    if (instrumentId) db.update(instruments).set(parsed.data).where(eq(instruments.id, instrumentId)).run();
    else db.insert(instruments).values(parsed.data).run();
  } catch (e) {
    if (isUniqueError(e)) return { error: `Instrument ${parsed.data.symbol} już istnieje.` };
    throw e;
  }
  revalidateAll();
  return { ok: true };
}

export async function setInstrumentArchived(fd: FormData) {
  const instrumentId = id(fd);
  if (!instrumentId) return;
  getDb()
    .update(instruments)
    .set({ archived: str(fd, "archived") === "true" })
    .where(eq(instruments.id, instrumentId))
    .run();
  revalidateAll();
}

export async function deleteInstrument(fd: FormData) {
  const instrumentId = id(fd);
  if (!instrumentId) return;
  const db = getDb();
  const used = db.select({ id: trades.id }).from(trades).where(eq(trades.instrumentId, instrumentId)).get();
  if (!used) db.delete(instruments).where(eq(instruments.id, instrumentId)).run();
  revalidateAll();
}

// ---------- Brokers ----------

export async function saveBroker(_: ActionState, fd: FormData): Promise<ActionState> {
  const name = str(fd, "name");
  if (!name) return { error: "Podaj nazwę brokera." };
  const values = { name, notes: str(fd, "notes") || null };
  const db = getDb();
  const brokerId = id(fd);
  try {
    if (brokerId) db.update(brokers).set(values).where(eq(brokers.id, brokerId)).run();
    else db.insert(brokers).values(values).run();
  } catch (e) {
    if (isUniqueError(e)) return { error: `Broker „${name}” już istnieje.` };
    throw e;
  }
  revalidateAll();
  return { ok: true };
}

export async function setBrokerArchived(fd: FormData) {
  const brokerId = id(fd);
  if (!brokerId) return;
  getDb().update(brokers).set({ archived: str(fd, "archived") === "true" }).where(eq(brokers.id, brokerId)).run();
  revalidateAll();
}

export async function deleteBroker(fd: FormData) {
  const brokerId = id(fd);
  if (!brokerId) return;
  const db = getDb();
  const used = db.select({ id: trades.id }).from(trades).where(eq(trades.brokerId, brokerId)).get();
  if (!used) db.delete(brokers).where(eq(brokers.id, brokerId)).run();
  revalidateAll();
}

// ---------- Tags ----------

export async function saveTagGroup(_: ActionState, fd: FormData): Promise<ActionState> {
  const name = str(fd, "name");
  if (!name) return { error: "Podaj nazwę grupy." };
  const db = getDb();
  const groupId = id(fd);
  try {
    if (groupId) db.update(tagGroups).set({ name }).where(eq(tagGroups.id, groupId)).run();
    else {
      const last = db.select({ p: max(tagGroups.position) }).from(tagGroups).get();
      db.insert(tagGroups).values({ name, position: (last?.p ?? -1) + 1 }).run();
    }
  } catch (e) {
    if (isUniqueError(e)) return { error: `Grupa „${name}” już istnieje.` };
    throw e;
  }
  revalidateAll();
  return { ok: true };
}

export async function deleteTagGroup(fd: FormData) {
  const groupId = id(fd);
  if (!groupId) return;
  // Tags of the group stay, as ungrouped (ON DELETE SET NULL).
  getDb().delete(tagGroups).where(eq(tagGroups.id, groupId)).run();
  revalidateAll();
}

export async function moveTagGroup(fd: FormData) {
  const groupId = id(fd);
  const dir = str(fd, "dir") === "up" ? -1 : 1;
  if (!groupId) return;
  const db = getDb();
  const groups = db.select().from(tagGroups).orderBy(tagGroups.position, tagGroups.name).all();
  const i = groups.findIndex((g) => g.id === groupId);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= groups.length) return;
  [groups[i], groups[j]] = [groups[j], groups[i]];
  db.transaction((tx) => {
    groups.forEach((g, pos) => tx.update(tagGroups).set({ position: pos }).where(eq(tagGroups.id, g.id)).run());
  });
  revalidateAll();
}

export async function saveTag(_: ActionState, fd: FormData): Promise<ActionState> {
  const name = str(fd, "name");
  if (!name) return { error: "Podaj nazwę tagu." };
  const color = /^#[0-9a-f]{6}$/i.test(str(fd, "color")) ? str(fd, "color") : "#64748b";
  const groupId = id(fd, "groupId");
  const tagId = id(fd);
  const points = parseTagPoints(str(fd, "points"));
  if (points === "invalid") return { error: `Punkty muszą być liczbą całkowitą od -${MAX_TAG_POINTS} do ${MAX_TAG_POINTS}.` };
  const db = getDb();
  // SQLite treats NULL group ids as distinct, so check duplicates by hand.
  const dup = db
    .select({ id: tags.id })
    .from(tags)
    .where(
      and(
        eq(tags.name, name),
        groupId ? eq(tags.groupId, groupId) : isNull(tags.groupId),
        tagId ? ne(tags.id, tagId) : undefined,
      ),
    )
    .get();
  if (dup) return { error: `Tag „${name}” już jest w tej grupie.` };
  const values = { name, color, groupId, points };
  if (tagId) db.update(tags).set(values).where(eq(tags.id, tagId)).run();
  else db.insert(tags).values(values).run();
  revalidateAll();
  return { ok: true };
}

export async function setTagArchived(fd: FormData) {
  const tagId = id(fd);
  if (!tagId) return;
  getDb().update(tags).set({ archived: str(fd, "archived") === "true" }).where(eq(tags.id, tagId)).run();
  revalidateAll();
}

export async function deleteTag(fd: FormData) {
  const tagId = id(fd);
  if (!tagId) return;
  const db = getDb();
  const used = db.select({ id: tradeTags.tradeId }).from(tradeTags).where(eq(tradeTags.tagId, tagId)).get();
  if (!used) db.delete(tags).where(eq(tags.id, tagId)).run();
  revalidateAll();
}

// ---------- Trades ----------

export async function saveTrade(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = parseTradeForm(fd);
  if (!parsed.ok) return { errors: parsed.errors, error: "Popraw zaznaczone pola." };
  const { tagIds, legs, ...meta } = parsed.data;
  // The trade's own prices, size, times and profit are totals of its parts.
  const values = { ...meta, ...legTotals(legs) };

  const files = imageFiles(fd);
  const fileError = imageError(files);
  if (fileError) return { error: fileError };
  const removeIds = fd.getAll("removeScreenshot").map(String);

  const db = getDb();
  let tradeId = id(fd);
  if (tradeId && !db.select({ id: trades.id }).from(trades).where(eq(trades.id, tradeId)).get()) {
    return { error: "To zagranie już nie istnieje." };
  }
  const positionIds = legs.map((l) => l.brokerPositionId).filter((p): p is string => !!p);
  if (positionIds.length) {
    const taken = db
      .select({ pid: tradeLegs.brokerPositionId, tradeId: tradeLegs.tradeId })
      .from(tradeLegs)
      .where(and(inArray(tradeLegs.brokerPositionId, positionIds), tradeId ? ne(tradeLegs.tradeId, tradeId) : undefined))
      .get();
    if (taken) return { error: `Pozycja ${taken.pid} jest już zapisana w innym zagraniu (nr ${taken.tradeId}).` };
  }

  // Write files first; the database rows then point at files that exist.
  const saved = await storeImages(files);

  let removedFiles: string[] = [];
  db.transaction((tx) => {
    if (tradeId) {
      tx.update(trades).set(values).where(eq(trades.id, tradeId)).run();
      tx.delete(tradeTags).where(eq(tradeTags.tradeId, tradeId)).run();
      tx.delete(tradeLegs).where(eq(tradeLegs.tradeId, tradeId)).run();
    } else {
      tradeId = tx.insert(trades).values(values).returning({ id: trades.id }).get().id;
    }
    tx.insert(tradeLegs).values(legs.map((l, position) => ({ ...l, tradeId: tradeId!, position }))).run();
    if (tagIds.length) tx.insert(tradeTags).values(tagIds.map((tagId) => ({ tradeId: tradeId!, tagId }))).run();

    if (removeIds.length) {
      const where = and(eq(screenshots.tradeId, tradeId!), inArray(screenshots.id, removeIds));
      removedFiles = tx.select({ fileName: screenshots.fileName }).from(screenshots).where(where).all().map((r) => r.fileName);
      tx.delete(screenshots).where(where).run();
    }
    if (saved.length) {
      const last = tx.select({ p: max(screenshots.position) }).from(screenshots).where(eq(screenshots.tradeId, tradeId!)).get();
      const start = (last?.p ?? -1) + 1;
      tx.insert(screenshots).values(saved.map((s, i) => ({ ...s, tradeId: tradeId!, position: start + i }))).run();
    }
  });
  await removeFiles(removedFiles);

  revalidateAll();
  redirect(`/trades/${tradeId}`);
}

export async function deleteTrade(fd: FormData) {
  const tradeId = id(fd);
  if (!tradeId) return;
  const db = getDb();
  const files = db.select({ fileName: screenshots.fileName }).from(screenshots).where(eq(screenshots.tradeId, tradeId)).all();
  db.delete(trades).where(eq(trades.id, tradeId)).run();
  await removeFiles(files.map((f) => f.fileName));
  revalidateAll();
  redirect("/");
}

const imageFiles = (fd: FormData) =>
  fd.getAll("screenshots").filter((f): f is File => f instanceof File && f.size > 0);

function imageError(files: File[]): string | null {
  for (const f of files) {
    if (!ALLOWED_IMAGE_TYPES[f.type]) return `Plik ${f.name}: dozwolone są obrazy PNG, JPG, WEBP i GIF.`;
    if (f.size > MAX_SCREENSHOT_BYTES) return `Plik ${f.name} jest większy niż 15 MB.`;
  }
  return null;
}

/** Writes uploaded images to disk under new random names. */
async function storeImages(files: File[]) {
  await fs.mkdir(UPLOADS_DIR, { recursive: true });
  const saved: { id: string; fileName: string; mimeType: string }[] = [];
  for (const f of files) {
    const imageId = randomUUID();
    const fileName = `${imageId}.${ALLOWED_IMAGE_TYPES[f.type]}`;
    await fs.writeFile(uploadPath(fileName), Buffer.from(await f.arrayBuffer()));
    saved.push({ id: imageId, fileName, mimeType: f.type });
  }
  return saved;
}

async function removeFiles(fileNames: string[]) {
  await Promise.all(
    fileNames.map((name) => fs.rm(uploadPath(name), { force: true })),
  );
}

// ---------- Import from a screenshot ----------

/**
 * Reads a position screenshot with Claude and finds where it belongs:
 * the trade that already has its position number, or open trades it could
 * be an add-on to. Nothing is saved here; the user confirms in the form.
 */
export async function readScreenshot(fd: FormData): Promise<ImportResult> {
  const file = fd.get("image");
  if (!(file instanceof File) || file.size === 0) return { error: "Wklej albo wybierz zrzut ekranu." };
  if (!["image/png", "image/jpeg", "image/webp", "image/gif"].includes(file.type))
    return { error: "Dozwolone są obrazy PNG, JPG, WEBP i GIF." };
  if (file.size > 5 * 1024 * 1024) return { error: "Zrzut jest większy niż 5 MB." };

  let read;
  try {
    read = await readPositionScreenshot(
      Buffer.from(await file.arrayBuffer()),
      file.type as "image/png" | "image/jpeg" | "image/webp" | "image/gif",
    );
  } catch (e) {
    if (e instanceof ReaderError) return { error: e.message };
    console.error(e);
    return { error: "Nie udało się odczytać zrzutu. Szczegóły są w konsoli serwera." };
  }

  const db = getDb();
  const instrument = matchInstrument(read.symbol, listInstruments(db, { includeArchived: true }));
  const broker = db.select({ id: brokers.id, name: brokers.name }).from(brokers).where(eq(brokers.archived, false)).all()
    .find((b) => /xtb/i.test(b.name));

  const load = (tradeId: number): ImportTrade | null => {
    const t = getTrade(db, tradeId);
    if (!t) return null;
    return {
      id: t.id, instrumentId: t.instrumentId, brokerId: t.brokerId, direction: t.direction, rating: t.rating,
      description: t.description, tagIds: t.tags.map((x) => x.id), screenshots: t.screenshots.map((s) => ({ id: s.id })),
      legs: t.legs.map(legToForm), symbol: t.instrument.symbol, openedAt: t.openedAt, closedAt: t.closedAt,
    };
  };

  const existingId = read.positionId ? tradeIdForPosition(db, read.positionId) : null;
  const existing = existingId ? load(existingId) : null;
  // Opened from a trade's page: that trade comes first, even if it is closed.
  const askedId = id(fd, "tradeId");
  const candidateIds = existing
    ? []
    : [...new Set([
        ...(askedId ? [askedId] : []),
        ...(instrument && read.direction ? openTradeIds(db, instrument.id, read.direction) : []),
      ])];
  const candidates = candidateIds.map(load).filter((t): t is ImportTrade => t != null);

  return { read, instrumentId: instrument?.id ?? null, brokerId: broker?.id ?? null, existing, candidates };
}

/** Adds an instrument the screenshot named but the list does not have yet. */
export async function addInstrumentFromImport(fd: FormData): Promise<{ error: string } | { id: number; symbol: string; pipSize: number }> {
  const parsed = parseInstrumentForm(fd);
  if (!parsed.ok) return { error: Object.values(parsed.errors)[0] };
  const db = getDb();
  try {
    const row = db.insert(instruments).values(parsed.data).returning().get();
    revalidateAll();
    return { id: row.id, symbol: row.symbol, pipSize: row.pipSize };
  } catch (e) {
    if (isUniqueError(e)) return { error: `Instrument ${parsed.data.symbol} już istnieje.` };
    throw e;
  }
}

// ---------- Thoughts ----------

export type LoadedPost = { error: string; existingId?: number } | { post: XPost };

/** Reads a post from X by its link. Nothing is saved; the user confirms in the form. */
export async function loadXPost(rawUrl: string, thoughtId: number | null): Promise<LoadedPost> {
  const link = parseXUrl(String(rawUrl));
  if (!link) return { error: "To nie wygląda na link do wpisu na X, np. https://x.com/autor/status/123." };
  const existingId = thoughtIdForPost(getDb(), link.postId);
  if (existingId && existingId !== thoughtId) return { error: "Masz już ten wpis w bibliotece.", existingId };
  try {
    return { post: await fetchXPost(link) };
  } catch (e) {
    if (e instanceof XPostError) return { error: e.message };
    throw e;
  }
}

export async function saveThought(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = parseThoughtForm(fd);
  if (!parsed.ok) return { errors: parsed.errors, error: "Popraw zaznaczone pola." };
  const { tagIds, ...values } = parsed.data;
  const files = imageFiles(fd);
  const fileError = imageError(files);
  if (fileError) return { error: fileError };
  const removeIds = fd.getAll("removeScreenshot").map(String);

  const db = getDb();
  let thoughtId = id(fd);
  if (thoughtId && !db.select({ id: thoughts.id }).from(thoughts).where(eq(thoughts.id, thoughtId)).get())
    return { error: "Ta myśl już nie istnieje." };
  const duplicate = values.xPostId ? thoughtIdForPost(db, values.xPostId) : null;
  if (duplicate && duplicate !== thoughtId) return { error: "Masz już ten wpis w bibliotece." };
  const kept = thoughtId
    ? db.select({ id: thoughtImages.id }).from(thoughtImages).where(eq(thoughtImages.thoughtId, thoughtId)).all()
        .filter((i) => !removeIds.includes(i.id)).length
    : 0;
  if (!values.text && files.length + kept === 0) return { error: "Wpisz treść albo dodaj zrzut ekranu." };

  const saved = await storeImages(files);
  let removedFiles: string[] = [];
  db.transaction((tx) => {
    if (thoughtId) {
      tx.update(thoughts).set(values).where(eq(thoughts.id, thoughtId)).run();
      tx.delete(thoughtTagLinks).where(eq(thoughtTagLinks.thoughtId, thoughtId)).run();
    } else {
      thoughtId = tx.insert(thoughts).values(values).returning({ id: thoughts.id }).get().id;
    }
    if (tagIds.length)
      tx.insert(thoughtTagLinks).values(tagIds.map((tagId) => ({ thoughtId: thoughtId!, tagId }))).run();
    if (removeIds.length) {
      const where = and(eq(thoughtImages.thoughtId, thoughtId!), inArray(thoughtImages.id, removeIds));
      removedFiles = tx.select({ fileName: thoughtImages.fileName }).from(thoughtImages).where(where).all().map((r) => r.fileName);
      tx.delete(thoughtImages).where(where).run();
    }
    if (saved.length) {
      const last = tx.select({ p: max(thoughtImages.position) }).from(thoughtImages).where(eq(thoughtImages.thoughtId, thoughtId!)).get();
      const start = (last?.p ?? -1) + 1;
      tx.insert(thoughtImages).values(saved.map((s, i) => ({ ...s, thoughtId: thoughtId!, position: start + i }))).run();
    }
  });
  await removeFiles(removedFiles);

  revalidateAll();
  redirect("/thoughts");
}

export async function deleteThought(fd: FormData) {
  const thoughtId = id(fd);
  if (!thoughtId) return;
  const db = getDb();
  const files = db.select({ fileName: thoughtImages.fileName }).from(thoughtImages).where(eq(thoughtImages.thoughtId, thoughtId)).all();
  db.delete(thoughts).where(eq(thoughts.id, thoughtId)).run();
  await removeFiles(files.map((f) => f.fileName));
  revalidateAll();
  redirect("/thoughts");
}

export async function setThoughtStarred(fd: FormData) {
  const thoughtId = id(fd);
  if (!thoughtId) return;
  getDb().update(thoughts).set({ starred: str(fd, "starred") === "true" }).where(eq(thoughts.id, thoughtId)).run();
  revalidateAll();
}

export async function saveThoughtTag(_: unknown, fd: FormData): Promise<{ ok?: boolean; error?: string; id?: number } | null> {
  const name = str(fd, "name");
  if (!name) return { error: "Podaj nazwę tagu." };
  const color = /^#[0-9a-f]{6}$/i.test(str(fd, "color")) ? str(fd, "color") : "#64748b";
  const db = getDb();
  let tagId = id(fd);
  try {
    if (tagId) db.update(thoughtTags).set({ name, color }).where(eq(thoughtTags.id, tagId)).run();
    else tagId = db.insert(thoughtTags).values({ name, color }).returning({ id: thoughtTags.id }).get().id;
  } catch (e) {
    if (isUniqueError(e)) return { error: `Tag „${name}” już istnieje.` };
    throw e;
  }
  revalidateAll();
  return { ok: true, id: tagId };
}

export async function deleteThoughtTag(fd: FormData) {
  const tagId = id(fd);
  if (!tagId) return;
  // Thoughts stay; only the label is taken off them.
  getDb().delete(thoughtTags).where(eq(thoughtTags.id, tagId)).run();
  revalidateAll();
}

/** A few thoughts to read before a trade. */
export async function startReview(): Promise<Thought[]> {
  return pickForReview(listThoughts(getDb()));
}

/** Notes that a thought was shown, so the next review starts with others. */
export async function markReviewed(thoughtId: number) {
  if (!Number.isInteger(thoughtId)) return;
  const now = new Date().toISOString();
  // updatedAt is about edits, so it keeps its value.
  getDb().update(thoughts).set({ lastReviewedAt: now, updatedAt: sql`${thoughts.updatedAt}` }).where(eq(thoughts.id, thoughtId)).run();
}

// ---------- Settings ----------

export async function saveSettings(_: ActionState, fd: FormData): Promise<ActionState> {
  const currency = str(fd, "currency").toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) return { error: "Waluta to trzyliterowy kod, np. PLN." };
  getDb()
    .insert(settings)
    .values({ key: "currency", value: currency })
    .onConflictDoUpdate({ target: settings.key, set: { value: currency } })
    .run();
  revalidateAll();
  return { ok: true };
}
