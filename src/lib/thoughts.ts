export type ThoughtTag = { id: number; name: string; color: string };
export type Thought = {
  id: number;
  url: string | null;
  author: string | null;
  handle: string | null;
  postedOn: string | null;
  text: string;
  comment: string | null;
  starred: boolean;
  lastReviewedAt: string | null;
  tags: ThoughtTag[];
  imageIds: string[];
};

export type ThoughtFilter = { query: string; tagIds: number[]; starredOnly: boolean };

/** Lower case without Polish accents, so "zadza" also finds "żądza". */
const fold = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/ł/g, "l");

/** Every typed word and every selected tag must match. */
export function filterThoughts(list: Thought[], f: ThoughtFilter): Thought[] {
  const words = fold(f.query).split(/\s+/).filter(Boolean);
  return list.filter((t) => {
    if (f.starredOnly && !t.starred) return false;
    if (!f.tagIds.every((id) => t.tags.some((tag) => tag.id === id))) return false;
    if (words.length === 0) return true;
    const text = fold([t.text, t.comment, t.author, t.handle && `@${t.handle}`, ...t.tags.map((x) => x.name)].filter(Boolean).join(" "));
    return words.every((w) => text.includes(w));
  });
}

export const REVIEW_SIZE = 5;
const REVIEW_STARRED = 3;

/**
 * Picks thoughts for a pre-trade review: starred ones first, then the rest,
 * each group starting with those not seen for the longest time. Starred ones
 * take at most three places while there are others, so those also come round.
 */
export function pickForReview(list: Thought[], size = REVIEW_SIZE): Thought[] {
  const oldestFirst = list.toSorted(
    (a, b) => (a.lastReviewedAt ?? "").localeCompare(b.lastReviewedAt ?? "") || a.id - b.id,
  );
  const starred = oldestFirst.filter((t) => t.starred);
  const others = oldestFirst.filter((t) => !t.starred);
  const starredCount = Math.max(Math.min(REVIEW_STARRED, size), size - others.length);
  const picked = starred.slice(0, starredCount);
  return [...picked, ...others.slice(0, size - picked.length)];
}
