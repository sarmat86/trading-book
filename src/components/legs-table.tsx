import { formatDateTime, formatMoney, formatNumber, formatPips, resultClass } from "@/lib/format";

type LegRow = {
  id: number;
  openedAt: string;
  closedAt: string | null;
  entryPrice: number;
  exitPrice: number | null;
  size: number;
  profit: number | null;
  pips: number | null;
};

/** The parts of one trade: each entry with its own close and profit. */
export function LegsTable({ legs, currency, compact = false }: { legs: LegRow[]; currency: string; compact?: boolean }) {
  const cell = compact ? "px-3 py-1" : "px-4 py-2";
  return (
    <table className={`w-full ${compact ? "text-xs" : "text-sm"}`}>
      <thead className="text-left text-xs text-slate-500">
        <tr>
          <th className={`${cell} font-medium`}>#</th>
          <th className={`${cell} font-medium`}>Otwarcie</th>
          <th className={`${cell} text-right font-medium`}>Cena</th>
          <th className={`${cell} text-right font-medium`}>Wielkość</th>
          <th className={`${cell} font-medium`}>Zamknięcie</th>
          <th className={`${cell} text-right font-medium`}>Cena</th>
          <th className={`${cell} text-right font-medium`}>Pipsy</th>
          <th className={`${cell} text-right font-medium`}>Zysk</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100">
        {legs.map((l, i) => (
          <tr key={l.id}>
            <td className={`${cell} text-slate-400`}>{i + 1}</td>
            <td className={`${cell} whitespace-nowrap`}>{formatDateTime(l.openedAt)}</td>
            <td className={`${cell} text-right`}>{formatNumber(l.entryPrice)}</td>
            <td className={`${cell} text-right`}>{formatNumber(l.size)}</td>
            <td className={`${cell} whitespace-nowrap`}>{l.closedAt ? formatDateTime(l.closedAt) : <span className="text-slate-400">otwarta</span>}</td>
            <td className={`${cell} text-right`}>{formatNumber(l.exitPrice)}</td>
            <td className={`${cell} text-right ${resultClass(l.pips)}`}>{formatPips(l.pips)}</td>
            <td className={`${cell} text-right font-medium ${resultClass(l.profit)}`}>{formatMoney(l.profit, currency)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
