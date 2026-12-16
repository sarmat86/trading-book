"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { deleteBroker, saveBroker, setBrokerArchived } from "@/app/actions";

type Broker = { id: number; name: string; notes: string | null; archived: boolean; tradeCount: number };

/** Add form (no `broker`) or inline edit form for one broker. */
export function BrokerForm({ broker, onDone }: { broker?: Broker; onDone?: () => void }) {
  const [state, action, pending] = useActionState(saveBroker, null);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!state?.ok) return;
    if (onDone) onDone();
    else formRef.current?.reset();
  }, [state, onDone]);
  return (
    <form ref={formRef} action={action} className="flex flex-wrap items-center gap-2">
      {broker && <input type="hidden" name="id" value={broker.id} />}
      <input name="name" className="input w-48" placeholder="np. XTB" required defaultValue={broker?.name} aria-label="Nazwa" />
      <input name="notes" className="input min-w-48 flex-1" placeholder="Notatka, np. numer konta" defaultValue={broker?.notes ?? ""}
        aria-label="Notatka" />
      <button className={broker ? "btn-secondary" : "btn-primary"} disabled={pending}>{broker ? "Zapisz" : "Dodaj"}</button>
      {onDone && <button type="button" className="btn-ghost" onClick={onDone}>Anuluj</button>}
      {state?.error && <p role="alert" className="basis-full text-sm text-rose-600">{state.error}</p>}
    </form>
  );
}

export function BrokerRow({ broker: b }: { broker: Broker }) {
  const [editing, setEditing] = useState(false);
  if (editing) {
    return (
      <li className="bg-slate-50 px-4 py-3">
        <BrokerForm broker={b} onDone={() => setEditing(false)} />
      </li>
    );
  }
  return (
    <li className={`flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 ${b.archived ? "opacity-50" : ""}`}>
      <span className="w-40 font-semibold">{b.name}</span>
      <span className="min-w-32 flex-1 text-sm text-slate-500">{b.notes}</span>
      <span className="w-24 text-sm text-slate-500">{b.tradeCount} zagrań</span>
      <span className="flex gap-1">
        <button className="btn-ghost" onClick={() => setEditing(true)}>Edytuj</button>
        <form action={setBrokerArchived}>
          <input type="hidden" name="id" value={b.id} />
          <input type="hidden" name="archived" value={String(!b.archived)} />
          <button className="btn-ghost" title={b.archived ? "" : "Ukrywa brokera przy dodawaniu zagrań"}>
            {b.archived ? "Przywróć" : "Archiwizuj"}
          </button>
        </form>
        {b.tradeCount === 0 && (
          <form action={deleteBroker}>
            <input type="hidden" name="id" value={b.id} />
            <button className="btn-danger">Usuń</button>
          </form>
        )}
      </span>
    </li>
  );
}
