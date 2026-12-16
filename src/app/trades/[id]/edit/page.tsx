import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { TradeForm } from "@/components/trade-form";
import { getCurrency, getTrade, listBrokers, listInstruments, listTagGroups } from "@/lib/data";

export const metadata: Metadata = { title: "Edycja zagrania" };

export default function EditTradePage({ params }: PageProps<"/trades/[id]/edit">) {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Edycja zagrania</h1>
      <Suspense fallback={<p className="text-slate-500">Wczytywanie…</p>}>
        <EditTrade params={params} />
      </Suspense>
    </div>
  );
}

async function EditTrade({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const trade = await getTrade(Number(id));
  if (!trade) notFound();
  const [allInstruments, allBrokers, allGroups, currency] = await Promise.all([
    listInstruments({ includeArchived: true }),
    listBrokers({ includeArchived: true }),
    listTagGroups({ includeArchived: true }),
    getCurrency(),
  ]);
  const tagIds = trade.tags.map((t) => t.id);
  // Archived items stay available only where this trade already uses them.
  const instruments = allInstruments.filter((i) => !i.archived || i.id === trade.instrumentId);
  const brokers = allBrokers.filter((b) => !b.archived || b.id === trade.brokerId);
  const tagGroups = allGroups.map((g) => ({ ...g, tags: g.tags.filter((t) => !t.archived || tagIds.includes(t.id)) }));
  return (
    <TradeForm
      instruments={instruments}
      brokers={brokers}
      tagGroups={tagGroups}
      currency={currency}
      trade={{ ...trade, tagIds, screenshots: trade.screenshots.map((s) => ({ id: s.id })) }}
    />
  );
}
