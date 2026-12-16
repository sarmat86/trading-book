"use client";

import { useState } from "react";
import { deleteInstrument, setInstrumentArchived } from "@/app/actions";
import { CONTRACT_KIND_LABELS, formatNumber, INSTRUMENT_TYPE_LABELS } from "@/lib/format";
import { InstrumentForm } from "./instrument-form";

type Row = {
  id: number;
  symbol: string;
  name: string | null;
  type: string;
  contractKind: string;
  pipSize: number;
  notes: string | null;
  archived: boolean;
  tradeCount: number;
};

export function InstrumentRow({ instrument: i }: { instrument: Row }) {
  const [editing, setEditing] = useState(false);
  if (editing) {
    return (
      <li className="bg-slate-50 px-4 py-3">
        <InstrumentForm instrument={i} onDone={() => setEditing(false)} />
      </li>
    );
  }
  return (
    <li className={`flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 ${i.archived ? "opacity-50" : ""}`}>
      <span className="w-28 font-mono font-semibold">{i.symbol}</span>
      <span className="min-w-32 flex-1 text-sm text-slate-600">
        {i.name}
        {i.notes && <span className="block text-xs text-slate-400">{i.notes}</span>}
      </span>
      <span className="w-36 text-sm">
        {INSTRUMENT_TYPE_LABELS[i.type]}
        <span className="text-slate-500"> · {CONTRACT_KIND_LABELS[i.contractKind]}</span>
      </span>
      <span className="w-28 text-sm text-slate-600">pips = {formatNumber(i.pipSize, 8)}</span>
      <span className="w-24 text-sm text-slate-500">{i.tradeCount} zagrań</span>
      <span className="flex gap-1">
        <button className="btn-ghost" onClick={() => setEditing(true)}>Edytuj</button>
        <form action={setInstrumentArchived}>
          <input type="hidden" name="id" value={i.id} />
          <input type="hidden" name="archived" value={String(!i.archived)} />
          <button className="btn-ghost" title={i.archived ? "" : "Ukrywa instrument przy dodawaniu zagrań"}>
            {i.archived ? "Przywróć" : "Archiwizuj"}
          </button>
        </form>
        {i.tradeCount === 0 && (
          <form action={deleteInstrument}>
            <input type="hidden" name="id" value={i.id} />
            <button className="btn-danger">Usuń</button>
          </form>
        )}
      </span>
    </li>
  );
}
