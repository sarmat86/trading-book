import type { Metadata } from "next";
import { Suspense } from "react";
import { ReviewButton } from "@/components/review-button";
import { TradeForm } from "@/components/trade-form";
import { getCurrency, listBrokers, listInstruments, listTagGroups } from "@/lib/data";

export const metadata: Metadata = { title: "Nowe zagranie" };

export default function NewTradePage() {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">Nowe zagranie</h1>
        <ReviewButton />
      </div>
      <Suspense fallback={<p className="text-slate-500">Wczytywanie…</p>}>
        <NewTrade />
      </Suspense>
    </div>
  );
}

async function NewTrade() {
  const [instruments, brokers, tagGroups, currency] = await Promise.all([
    listInstruments(),
    listBrokers(),
    listTagGroups(),
    getCurrency(),
  ]);
  return (
    <TradeForm instruments={instruments} brokers={brokers} tagGroups={tagGroups} currency={currency} defaultOpenedAt={nowLocal()} />
  );
}

/** Current time on this computer as "YYYY-MM-DDTHH:mm" (the app runs locally). */
function nowLocal() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
