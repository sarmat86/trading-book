import { formatDateTime, formatPoints } from "@/lib/format";
import type { TagScorePoint } from "@/lib/queries";

const W = 720;
const H = 160;
const PAD = { top: 12, right: 12, bottom: 20, left: 32 };

/**
 * Tag score of each tagged trade over time (bars) with the running average
 * of recent trades (line). Follows the list's filters.
 */
export function TagScoreChart({ points }: { points: TagScorePoint[] }) {
  if (points.length < 2) return null;

  const values = points.flatMap((p) => [p.score, p.average]);
  const max = Math.max(1, ...values);
  const min = Math.min(-1, ...values);
  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;
  const y = (v: number) => PAD.top + ((max - v) / (max - min)) * innerH;
  const step = innerW / points.length;
  const x = (i: number) => PAD.left + step * (i + 0.5);
  const barW = Math.max(2, Math.min(18, step * 0.6));
  const zero = y(0);
  const line = points.map((p, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(p.average).toFixed(1)}`).join(" ");
  const last = points[points.length - 1];

  return (
    <section className="card space-y-2 p-4">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="font-medium">Punkty tagów w czasie</h2>
        <p className="text-xs text-slate-500">
          słupki: punkty zagrania · linia: średnia z ostatnich 10 · teraz{" "}
          <span className={last.average > 0 ? "text-emerald-600" : last.average < 0 ? "text-rose-600" : ""}>
            {formatPoints(last.average)}
          </span>
        </p>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-40 w-full" role="img" aria-label="Punkty tagów kolejnych zagrań">
        <line x1={PAD.left} x2={W - PAD.right} y1={zero} y2={zero} className="stroke-slate-300" />
        <text x={PAD.left - 6} y={y(max) + 4} textAnchor="end" className="fill-slate-400 text-[10px]">{formatPoints(max)}</text>
        <text x={PAD.left - 6} y={zero + 4} textAnchor="end" className="fill-slate-400 text-[10px]">0</text>
        <text x={PAD.left - 6} y={y(min) + 4} textAnchor="end" className="fill-slate-400 text-[10px]">{formatPoints(min)}</text>
        {points.map((p, i) => (
          <rect key={p.id} x={x(i) - barW / 2} width={barW}
            y={Math.min(zero, y(p.score))} height={Math.max(1, Math.abs(y(p.score) - zero))}
            className={p.score > 0 ? "fill-emerald-500/60" : p.score < 0 ? "fill-rose-500/60" : "fill-slate-300"}>
            <title>{`${formatDateTime(p.openedAt)}: ${formatPoints(p.score)} pkt (średnia ${formatPoints(p.average)})`}</title>
          </rect>
        ))}
        <path d={line} fill="none" strokeWidth={2} className="stroke-slate-800" />
        <text x={PAD.left} y={H - 4} className="fill-slate-400 text-[10px]">{formatDateTime(points[0].openedAt).slice(0, 10)}</text>
        <text x={W - PAD.right} y={H - 4} textAnchor="end" className="fill-slate-400 text-[10px]">
          {formatDateTime(last.openedAt).slice(0, 10)}
        </text>
      </svg>
    </section>
  );
}
