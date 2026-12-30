import type { Metadata } from "next";
import { Suspense } from "react";
import { ReviewButton } from "@/components/review-button";
import { ScreenshotImport } from "@/components/screenshot-import";
import { getCurrency, listBrokers, listInstruments, listTagGroups } from "@/lib/data";

export const metadata: Metadata = { title: "Zagranie ze zrzutu" };

export default function ImportPage() {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold">Zagranie ze zrzutu</h1>
          <p className="text-sm text-slate-500">
            Claude odczyta pozycję ze zrzutu i wypełni formularz. Nic się nie zapisze, dopóki go nie zatwierdzisz.
          </p>
        </div>
        <ReviewButton />
      </div>
      <Suspense fallback={<p className="text-slate-500">Wczytywanie…</p>}>
        <Import />
      </Suspense>
    </div>
  );
}

async function Import() {
  const [instruments, brokers, tagGroups, currency] = await Promise.all([
    listInstruments({ includeArchived: true }),
    listBrokers(),
    listTagGroups(),
    getCurrency(),
  ]);
  // Archived instruments stay so an add-on to an old open trade still shows its instrument.
  return <ScreenshotImport instruments={instruments} brokers={brokers} tagGroups={tagGroups} currency={currency} />;
}
