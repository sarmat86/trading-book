import { describe, expect, it } from "vitest";
import { openDb } from "@/db";
import { thoughtImages, thoughts, thoughtTagLinks, thoughtTags } from "@/db/schema";
import { listThoughts, listThoughtTags, thoughtIdForPost } from "./queries";
import { filterThoughts, pickForReview, type Thought } from "./thoughts";
import { parseThoughtForm } from "./validation";

const make = (id: number, over: Partial<Thought> = {}): Thought => ({
  id, url: null, author: null, handle: null, postedOn: null, text: "", comment: null,
  starred: false, lastReviewedAt: null, tags: [], imageIds: [], ...over,
});
const ids = (list: Thought[]) => list.map((t) => t.id);

describe("filterThoughts", () => {
  const risk = { id: 1, name: "ryzyko", color: "#000000" };
  const mind = { id: 2, name: "psychologia", color: "#000000" };
  const list = [
    make(1, { text: "Żądza zysku gubi", tags: [risk, mind], starred: true }),
    make(2, { text: "Tnij straty", comment: "Łatwo zapomnieć", handle: "trader", tags: [risk] }),
  ];
  const run = (over: object) => ids(filterThoughts(list, { query: "", tagIds: [], starredOnly: false, ...over }));

  it("searches text, comment and author without accents or case", () => {
    expect(run({ query: "zadza ZYSKU" })).toEqual([1]);
    expect(run({ query: "latwo" })).toEqual([2]);
    expect(run({ query: "@trader" })).toEqual([2]);
    expect(run({ query: "żądza straty" })).toEqual([]);
  });
  it("needs every selected tag, and the star when asked", () => {
    expect(run({ tagIds: [1] })).toEqual([1, 2]);
    expect(run({ tagIds: [1, 2] })).toEqual([1]);
    expect(run({ starredOnly: true })).toEqual([1]);
  });
});

describe("pickForReview", () => {
  it("puts starred first, then those not seen for the longest", () => {
    const list = [
      make(1, { lastReviewedAt: "2026-12-03" }), make(2, { lastReviewedAt: "2026-12-01" }), make(3),
      make(4, { starred: true, lastReviewedAt: "2026-12-05" }),
    ];
    expect(ids(pickForReview(list))).toEqual([4, 3, 2, 1]);
  });
  it("leaves room for others when many are starred", () => {
    const list = [1, 2, 3, 4, 5, 6].map((id) => make(id, { starred: true })).concat([7, 8, 9].map((id) => make(id)));
    expect(ids(pickForReview(list))).toEqual([1, 2, 3, 7, 8]);
  });
  it("fills up from either group when the other is short", () => {
    const starred = [1, 2, 3, 4, 5, 6].map((id) => make(id, { starred: true }));
    expect(ids(pickForReview(starred))).toEqual([1, 2, 3, 4, 5]);
    expect(ids(pickForReview([...starred, make(7)]))).toEqual([1, 2, 3, 4, 7]);
  });
});

describe("thought queries", () => {
  it("lists thoughts with tags and images; deleting a tag keeps the thought", () => {
    const db = openDb(":memory:");
    const t = db.insert(thoughts).values({ text: "Czekaj", xPostId: "20" }).returning().get();
    const tag = db.insert(thoughtTags).values({ name: "cierpliwość" }).returning().get();
    db.insert(thoughtTagLinks).values({ thoughtId: t.id, tagId: tag.id }).run();
    db.insert(thoughtImages).values({ id: "img", thoughtId: t.id, fileName: "img.png", mimeType: "image/png" }).run();
    expect(listThoughts(db)[0]).toMatchObject({ text: "Czekaj", tags: [{ name: "cierpliwość" }], imageIds: ["img"] });
    expect(listThoughtTags(db)[0].thoughtCount).toBe(1);
    expect(thoughtIdForPost(db, "20")).toBe(t.id);
    db.delete(thoughtTags).run();
    expect(listThoughts(db)[0].tags).toEqual([]);
  });
});

describe("parseThoughtForm", () => {
  it("normalizes the link and account", () => {
    const fd = new FormData();
    fd.set("url", "https://twitter.com/jack/status/20?s=20");
    fd.set("handle", "@jack");
    fd.set("text", "a\r\nb");
    expect(parseThoughtForm(fd)).toMatchObject({
      ok: true, data: { xPostId: "20", url: "https://x.com/jack/status/20", handle: "jack", text: "a\nb", starred: false },
    });
  });
  it("rejects other links", () => {
    const fd = new FormData();
    fd.set("url", "https://example.com");
    expect(parseThoughtForm(fd)).toMatchObject({ ok: false, errors: { url: expect.any(String) } });
  });
});
