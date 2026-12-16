import { formatDateTime, formatMoney, formatNumber, formatPips, resultClass } from "@/lib/format";

type LegRow = {
  id: number;
  openedAt: string;
  closedAt: string | null;
  entryPrice: number;
  exitPrice: number | null;
  size: number;
  profit: number | null;
  brokerPositionId: string | null;
  pips: number | null;
};

/** The parts of one trade: each entry with its own close and profit. */
export function LegsTable({ legs, currency, compact = false }: { legs: LegRow[]; currency: string; compact?: boolean }) {
  const cell = compact ? "px-3 py-1" : "px-4 py-2";
  const showId = legs.some((l) => l.brokerPositionId);
  const th = (label: string, right = false) => (
    <th className={`${cell} font-medium ${right ? "text-right" : ""}`}>{label}</th>
  );
  return (
    <table className={`w-full ${compact ? "text-xs" : "text-sm"}`}>
      <thead className="text-left text-xs text-slate-500">
        <tr>
          {th("#")}
          {showId && th("Nr pozycji")}
          {th("Otwarcie")}
          {th("Cena", true)}
          {th("Wielkość", true)}
          {th("Zamknięcie")}
          {th("Cena", true)}
          {th("Pipsy", true)}
          {th("Zysk", true)}
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100">
        {legs.map((l, i) => (
          <tr key={l.id}>
            <td className={`${cell} text-slate-400`}>{i + 1}</td>
            {showId && <td className={`${cell} font-mono`}>{l.brokerPositionId ?? "—"}</td>}
            <td className={`${cell} whitespace-nowrap`}>{formatDateTime(l.openedAt)}</td>
            <td className={`${cell} text-right`}>{formatNumber(l.entryPrice)}</td>
            <td className={`${cell} text-right`}>{formatNumber(l.size)}</td>
            <td className={`${cell} whitespace-nowrap`}>
              {l.closedAt ? formatDateTime(l.closedAt) : <span className="rounded bg-amber-100 px-1.5 text-amber-700">otwarta</span>}
            </td>
            <td className={`${cell} text-right`}>{formatNumber(l.exitPrice)}</td>
            <td className={`${cell} text-right ${resultClass(l.pips)}`}>{formatPips(l.pips)}</td>
            <td className={`${cell} text-right font-medium ${resultClass(l.profit)}`}>{formatMoney(l.profit, currency)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
