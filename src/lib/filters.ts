import { DIRECTIONS, type Direction } from "@/db/schema";

export type TradeFilter = {
  tagIds: number[];
  /** "all": trade has every selected tag; "any": at least one of them. */
  tagMode: "all" | "any";
  instrumentId?: number;
  direction?: Direction;
  result?: "win" | "loss";
  /** Dates as "YYYY-MM-DD", inclusive. */
  from?: string;
  to?: string;
  minRating?: number;
};

type Params = Record<string, string | string[] | undefined>;

const list = (v: string | string[] | undefined) =>
  v === undefined ? [] : Array.isArray(v) ? v : [v];
const first = (v: string | string[] | undefined) => list(v)[0];
const posInt = (v: string | undefined) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : undefined;
};
const isDate = (v: string | undefined): v is string => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v);

/** Reads the trade list filter from URL search params; ignores invalid values. */
export function parseFilter(params: Params): TradeFilter {
  const tagIds = [
    ...new Set(
      list(params.tag)
        .flatMap((v) => v.split(","))
        .map((v) => posInt(v))
        .filter((n): n is number => n !== undefined),
    ),
  ];
  const direction = first(params.direction);
  const result = first(params.result);
  const from = first(params.from);
  const to = first(params.to);
  const minRating = posInt(first(params.minRating));
  return {
    tagIds,
    tagMode: first(params.tagMode) === "any" ? "any" : "all",
    instrumentId: posInt(first(params.instrument)),
    direction: DIRECTIONS.includes(direction as Direction) ? (direction as Direction) : undefined,
    result: result === "win" || result === "loss" ? result : undefined,
    from: isDate(from) ? from : undefined,
    to: isDate(to) ? to : undefined,
    minRating: minRating && minRating <= 5 ? minRating : undefined,
  };
}
