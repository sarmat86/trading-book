import type { Metadata } from "next";
import { Suspense } from "react";
import { BrokerForm, BrokerRow } from "@/components/broker-forms";
import { listBrokers } from "@/lib/data";

export const metadata: Metadata = { title: "Brokerzy" };

export default function BrokersPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Brokerzy</h1>
        <p className="mt-1 text-sm text-slate-500">
          Broker, u którego zawarłeś zagranie. Wybierasz go przy dodawaniu zagrania.
        </p>
      </div>
      <section className="card p-4">
        <h2 className="mb-3 font-medium">Nowy broker</h2>
        <BrokerForm />
      </section>
      <Suspense fallback={<p className="text-slate-500">Wczytywanie…</p>}>
        <BrokerList />
      </Suspense>
    </div>
  );
}

async function BrokerList() {
  const rows = await listBrokers({ includeArchived: true });
  if (rows.length === 0) {
    return <p className="text-slate-500">Nie masz jeszcze brokerów. Dodaj pierwszego powyżej.</p>;
  }
  return (
    <ul className="card divide-y divide-slate-100">
      {rows.map((b) => (
        <BrokerRow key={b.id} broker={b} />
      ))}
    </ul>
  );
}
