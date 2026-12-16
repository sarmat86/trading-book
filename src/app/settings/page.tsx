import type { Metadata } from "next";
import { Suspense } from "react";
import { CurrencyForm } from "@/components/currency-form";
import { DATA_DIR } from "@/db";
import { getCurrency } from "@/lib/data";

export const metadata: Metadata = { title: "Ustawienia" };

export default function SettingsPage() {
  return (
    <div className="max-w-xl space-y-6">
      <h1 className="text-2xl font-semibold">Ustawienia</h1>
      <Suspense fallback={<p className="text-slate-500">Wczytywanie…</p>}>
        <Settings />
      </Suspense>
    </div>
  );
}

async function Settings() {
  const currency = await getCurrency();
  return (
    <>
      <section className="card space-y-3 p-4">
        <h2 className="font-medium">Waluta konta</h2>
        <CurrencyForm currency={currency} />
        <p className="text-xs text-slate-500">Wyniki wszystkich zagrań są pokazywane w tej walucie.</p>
      </section>
      <section className="card space-y-2 p-4">
        <h2 className="font-medium">Dane</h2>
        <p className="text-sm text-slate-600">
          Baza i screenshoty są w folderze <code className="rounded bg-slate-100 px-1">{DATA_DIR}</code>. Kopia
          zapasowa to skopiowanie tego folderu (najlepiej przy wyłączonej aplikacji).
        </p>
      </section>
    </>
  );
}
