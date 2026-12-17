import Link from "next/link";
import { Suspense } from "react";
import { ExpandableRow } from "@/components/expandable-row";
import { LegsTable } from "@/components/legs-table";
import { Rating } from "@/components/rating";
import { TagChip } from "@/components/tag-chip";
import { TradeFilters } from "@/components/trade-filters";
import { getCurrency, listInstruments, listTagGroups, listTrades } from "@/lib/data";
import { parseFilter } from "@/lib/filters";
import { TagScoreChart } from "@/components/tag-score-chart";
import { formatDateTime, formatMoney, formatPercent, formatPips, formatPoints, resultClass } from "@/lib/format";
import { summarize, tagScoreTimeline } from "@/lib/queries";

export default function TradesPage({ searchParams }: PageProps<"/">) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Zagrania</h1>
        <div className="flex gap-2">
          <Link href="/trades/import" className="btn-secondary">Dodaj ze zrzutu</Link>
          <Link href="/trades/new" className="btn-primary">+ Dodaj zagranie</Link>
        </div>
      </div>
      <Suspense fallback={<p className="text-slate-500">Wczytywanie…</p>}>
        <Trades searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Trades({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const filter = parseFilter(await searchParams);
  const [rows, instruments, tagGroups, currency] = await Promise.all([
    listTrades(filter),
    listInstruments({ includeArchived: true }),
    listTagGroups(),
    getCurrency(),
  ]);
  const s = summarize(rows);

  return (
    <>
      <TradeFilters key={JSON.stringify(filter)} filter={filter} instruments={instruments} tagGroups={tagGroups} />

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="Zagrania" value={String(s.count)} />
        <Stat label="Wynik" value={formatMoney(s.totalProfit, currency)} className={resultClass(s.totalProfit)} />
        <Stat label="Pipsy" value={formatPips(s.totalPips)} className={resultClass(s.totalPips)} />
        <Stat label="Skuteczność" value={formatPercent(s.winRate)} hint={`${s.wins} zysk / ${s.losses} strata`} />
        <Stat label="Średnia ocena" value={s.avgRating == null ? "—" : s.avgRating.toFixed(1)} />
        <Stat label="Śr. punkty tagów" value={formatPoints(s.avgTagScore)} className={resultClass(s.avgTagScore)}
          hint="na zagranie z tagami" />
      </dl>

      <TagScoreChart points={tagScoreTimeline(rows)} />

      {rows.length === 0 ? (
        <p className="card p-6 text-center text-slate-500">
          Brak zagrań dla tych filtrów. <Link href="/trades/new" className="underline">Dodaj zagranie</Link>.
        </p>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-slate-200 text-left text-xs text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-2 font-medium">Data</th>
                <th className="px-4 py-2 font-medium">Instrument</th>
                <th className="px-4 py-2 font-medium">Tagi</th>
                <th className="px-4 py-2 text-right font-medium">Punkty</th>
                <th className="px-4 py-2 text-right font-medium">Pipsy</th>
                <th className="px-4 py-2 text-right font-medium">Wynik</th>
                <th className="px-4 py-2 font-medium">Ocena</th>
                <th className="px-2 py-2"><span className="sr-only">Części</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((t) => (
                <ExpandableRow key={t.id} colSpan={8}
                  detailsLabel={t.legs.length > 1 ? `${t.legs.length} części` : undefined}
                  details={t.legs.length > 1 ? <LegsTable legs={t.legs} currency={currency} compact /> : undefined}>
                  <td className="px-4 py-2 whitespace-nowrap">
                    <Link href={`/trades/${t.id}`} className="after:absolute after:inset-0">{formatDateTime(t.openedAt)}</Link>
                  </td>
                  <td className="px-4 py-2 whitespace-nowrap">
                    <span className="font-mono font-medium">{t.symbol}</span>{" "}
                    <span className={`text-xs ${t.direction === "long" ? "text-emerald-600" : "text-rose-600"}`}>
                      {t.direction === "long" ? "LONG" : "SHORT"}
                    </span>
                    {t.closedAt == null && <span className="ml-2 rounded bg-amber-100 px-1.5 text-xs font-medium text-amber-700">otwarte</span>}
                    {t.screenshotCount > 0 && <span className="ml-2 text-xs text-slate-400" title="Screenshoty">🖼 {t.screenshotCount}</span>}
                  </td>
                  <td className="px-4 py-2">
                    <div className="flex flex-wrap gap-1">
                      {t.tags.map((tag) => <TagChip key={tag.id} name={tag.name} color={tag.color} />)}
                    </div>
                  </td>
                  <td className={`px-4 py-2 text-right whitespace-nowrap ${resultClass(t.tagScore)}`}>
                    {t.tags.length > 0 ? formatPoints(t.tagScore) : "—"}
                  </td>
                  <td className={`px-4 py-2 text-right whitespace-nowrap ${resultClass(t.pips)}`}>{formatPips(t.pips)}</td>
                  <td className={`px-4 py-2 text-right font-medium whitespace-nowrap ${resultClass(t.profit)}`}>
                    {formatMoney(t.profit, currency)}
                  </td>
                  <td className="px-4 py-2"><Rating value={t.rating} /></td>
                </ExpandableRow>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function Stat({ label, value, className = "", hint }: { label: string; value: string; className?: string; hint?: string }) {
  return (
    <div className="card px-4 py-3">
      <dt className="label">{label}</dt>
      <dd className={`text-lg font-semibold ${className}`}>{value}</dd>
      {hint && <dd className="text-xs text-slate-400">{hint}</dd>}
    </div>
  );
}
