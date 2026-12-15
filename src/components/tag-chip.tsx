import { formatPoints } from "@/lib/format";

/** A tag label; with `points` it also shows the tag's score, e.g. "FOMO −3". */
export function TagChip({ name, color, points }: { name: string; color: string; points?: number }) {
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium"
      style={{ borderColor: `${color}55`, backgroundColor: `${color}1a`, color }}
    >
      {name}
      {points != null && points !== 0 && <span className="opacity-70">{formatPoints(points)}</span>}
    </span>
  );
}
