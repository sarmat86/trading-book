"use client";

import { useActionState, useState } from "react";
import { saveInstrument, type ActionState } from "@/app/actions";
import { CONTRACT_KINDS, INSTRUMENT_TYPES } from "@/db/schema";
import { CONTRACT_KIND_LABELS, INSTRUMENT_TYPE_LABELS } from "@/lib/format";
import { defaultPipSize } from "@/lib/pips";

type Instrument = {
  id: number;
  symbol: string;
  name: string | null;
  type: string;
  contractKind: string;
  pipSize: number;
  notes: string | null;
};

/** Add form (no `instrument`) or inline edit form for one instrument. */
export function InstrumentForm({ instrument, onDone }: { instrument?: Instrument; onDone?: () => void }) {
  const [symbol, setSymbol] = useState(instrument?.symbol ?? "");
  const [type, setType] = useState(instrument?.type ?? "forex");
  const [contractKind, setContractKind] = useState(instrument?.contractKind ?? "cfd");
  const [pipSize, setPipSize] = useState(String(instrument?.pipSize ?? ""));
  const [pipTouched, setPipTouched] = useState(!!instrument);
  const [name, setName] = useState(instrument?.name ?? "");
  const [notes, setNotes] = useState(instrument?.notes ?? "");
  const [state, action, pending] = useActionState(async (prev: ActionState, fd: FormData) => {
    const result = await saveInstrument(prev, fd);
    if (result?.ok) {
      if (onDone) onDone();
      else {
        setSymbol("");
        setName("");
        setNotes("");
        setPipTouched(false);
      }
    }
    return result;
  }, null);

  // Suggest a pip size until the user types their own.
  const shownPipSize = pipTouched ? pipSize : String(defaultPipSize(type, symbol));

  return (
    <form action={action} className="grid grid-cols-2 gap-3 md:grid-cols-[8rem_1fr_9rem_8rem_8rem_1fr_auto] md:items-end">
      {instrument && <input type="hidden" name="id" value={instrument.id} />}
      <div>
        <label className="label" htmlFor={`symbol-${instrument?.id ?? "new"}`}>Symbol</label>
        <input id={`symbol-${instrument?.id ?? "new"}`} name="symbol" className="input uppercase" required
          placeholder="EURUSD" value={symbol} onChange={(e) => setSymbol(e.target.value)} />
      </div>
      <div>
        <label className="label">Nazwa</label>
        <input name="name" className="input" placeholder="np. Euro / Dolar" value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div>
        <label className="label">Typ</label>
        <select name="type" className="input" value={type} onChange={(e) => setType(e.target.value)}>
          {INSTRUMENT_TYPES.map((t) => (
            <option key={t} value={t}>{INSTRUMENT_TYPE_LABELS[t]}</option>
          ))}
        </select>
      </div>
      <div>
        <label className="label">Kontrakt</label>
        <select name="contractKind" className="input" value={contractKind} onChange={(e) => setContractKind(e.target.value)}>
          {CONTRACT_KINDS.map((k) => (
            <option key={k} value={k}>{CONTRACT_KIND_LABELS[k]}</option>
          ))}
        </select>
      </div>
      <div>
        <label className="label" title="O ile musi zmienić się cena, żeby był 1 pips">Wielkość pipsa</label>
        <input name="pipSize" className="input" inputMode="decimal" required value={shownPipSize}
          onChange={(e) => { setPipSize(e.target.value); setPipTouched(true); }} />
      </div>
      <div className="col-span-2 md:col-span-1">
        <label className="label">Notatka</label>
        <input name="notes" className="input" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>
      <div className="col-span-2 flex gap-2 md:col-span-1">
        <button className="btn-primary" disabled={pending}>{instrument ? "Zapisz" : "Dodaj"}</button>
        {onDone && <button type="button" className="btn-secondary" onClick={onDone}>Anuluj</button>}
      </div>
      {state?.error && <p role="alert" className="col-span-full text-sm text-rose-600">{state.error}</p>}
    </form>
  );
}
