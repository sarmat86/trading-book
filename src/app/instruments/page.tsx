import type { Metadata } from "next";
import { Suspense } from "react";
import { InstrumentForm } from "@/components/instrument-form";
import { InstrumentRow } from "@/components/instrument-row";
import { listInstruments } from "@/lib/data";

export const metadata: Metadata = { title: "Instrumenty" };

export default function InstrumentsPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Instrumenty</h1>
      <section className="card p-4">
        <h2 className="mb-3 font-medium">Nowy instrument</h2>
        <InstrumentForm />
      </section>
      <Suspense fallback={<p className="text-slate-500">Wczytywanie…</p>}>
        <InstrumentList />
      </Suspense>
    </div>
  );
}

async function InstrumentList() {
  const rows = await listInstruments({ includeArchived: true });
  if (rows.length === 0) {
    return <p className="text-slate-500">Nie masz jeszcze instrumentów. Dodaj pierwszy powyżej.</p>;
  }
  return (
    <ul className="card divide-y divide-slate-100">
      {rows.map((i) => (
        <InstrumentRow key={i.id} instrument={i} />
      ))}
    </ul>
  );
}
