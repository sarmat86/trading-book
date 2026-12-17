import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DeleteTradeButton } from "@/components/delete-trade-button";
import { LegsTable } from "@/components/legs-table";
import { Gallery } from "@/components/gallery";
import { Rating } from "@/components/rating";
import { TagChip } from "@/components/tag-chip";
import { getCurrency, getTrade } from "@/lib/data";
import { formatDateTime, formatMoney, formatNumber, formatPips, formatPoints, resultClass } from "@/lib/format";

export const metadata: Metadata = { title: "Zagranie" };

export default function TradePage({ params }: PageProps<"/trades/[id]">) {
  return (
    <Suspense fallback={<p className="text-slate-500">Wczytywanie…</p>}>
      <TradeDetails params={params} />
    </Suspense>
  );
}

async function TradeDetails({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [trade, currency] = await Promise.all([getTrade(Number(id)), getCurrency()]);
  if (!trade) notFound();

  const scaled = trade.legs.length > 1;
  const openLegs = trade.legs.filter((l) => !l.closedAt).length;
  const isOpen = trade.closedAt == null;
  const facts: [string, React.ReactNode][] = [
    [scaled ? "Pierwsze wejście" : "Otwarcie", formatDateTime(trade.openedAt)],
    [scaled ? "Ostatnie zamknięcie" : "Zamknięcie", isOpen
      ? <span key="o" className="rounded bg-amber-100 px-1.5 font-medium text-amber-700">
          otwarte{scaled ? ` (${openLegs} z ${trade.legs.length} części)` : ""}
        </span>
      : formatDateTime(trade.closedAt)],
    [scaled ? "Śr. cena otwarcia" : "Cena otwarcia", formatNumber(trade.entryPrice)],
    [scaled ? "Śr. cena zamknięcia" : "Cena zamknięcia", formatNumber(trade.exitPrice)],
    ["Wielkość", `${formatNumber(trade.size)} lot`],
    ["Broker", trade.broker?.name ?? "—"],
    ["Ocena", <Rating key="r" value={trade.rating} />],
    ["Punkty tagów", <span key="s" className={`font-semibold ${resultClass(trade.tagScore)}`}>{formatPoints(trade.tagScore)}</span>],
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start gap-4">
        <div className="flex-1">
          <Link href="/" className="text-sm text-slate-500 hover:underline">← Zagrania</Link>
          <h1 className="mt-1 flex items-center gap-3 text-2xl font-semibold">
            <span className="font-mono">{trade.instrument.symbol}</span>
            <span className={`rounded px-2 py-0.5 text-sm font-medium text-white ${trade.direction === "long" ? "bg-emerald-600" : "bg-rose-600"}`}>
              {trade.direction === "long" ? "LONG" : "SHORT"}
            </span>
          </h1>
        </div>
        <div className="text-right">
          <p className={`text-2xl font-semibold ${resultClass(trade.profit)}`}>{formatMoney(trade.profit, currency)}</p>
          {isOpen
            ? <p className="text-xs text-slate-500">{trade.profit == null ? "pozycja otwarta" : "zrealizowane do tej pory"}</p>
            : <p className={`text-sm ${resultClass(trade.pips)}`}>{formatPips(trade.pips)} pips</p>}
        </div>
        <div className="flex gap-2">
          <Link href={`/trades/import?do=${trade.id}`} className="btn-secondary">Dokładka ze zrzutu</Link>
          <Link href={`/trades/${trade.id}/edit`} className="btn-secondary">Edytuj</Link>
          <DeleteTradeButton id={trade.id} />
        </div>
      </div>

      <dl className="card grid grid-cols-2 gap-4 p-4 sm:grid-cols-3 lg:grid-cols-4">
        {facts.map(([k, v]) => (
          <div key={k}>
            <dt className="label">{k}</dt>
            <dd className="text-sm">{v}</dd>
          </div>
        ))}
      </dl>

      {trade.legs.length > 0 && (
        <section className="card overflow-x-auto">
          <h2 className="label px-4 pt-4">{scaled ? `Wejścia i zamknięcia (${trade.legs.length})` : "Pozycja"}</h2>
          <LegsTable legs={trade.legs} currency={currency} />
        </section>
      )}

      {trade.tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {trade.tags.map((t) => (
            <Link key={t.id} href={`/?tag=${t.id}`} title="Pokaż zagrania z tym tagiem">
              <TagChip name={t.name} color={t.color} points={t.points} />
            </Link>
          ))}
        </div>
      )}

      <section className="card p-4">
        <h2 className="label">Opis</h2>
        {trade.description ? (
          <p className="text-sm whitespace-pre-wrap">{trade.description}</p>
        ) : (
          <p className="text-sm text-slate-400">Brak opisu.</p>
        )}
      </section>

      {trade.screenshots.length > 0 && (
        <section className="space-y-2">
          <h2 className="label">Screenshoty</h2>
          <Gallery ids={trade.screenshots.map((s) => s.id)} />
        </section>
      )}
    </div>
  );
}
