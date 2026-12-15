"use client";

import { useActionState } from "react";
import { saveSettings } from "@/app/actions";

export function CurrencyForm({ currency }: { currency: string }) {
  const [state, action, pending] = useActionState(saveSettings, null);
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input name="currency" defaultValue={currency} maxLength={3} required aria-label="Waluta"
        className="input w-24 uppercase" />
      <button className="btn-primary" disabled={pending}>Zapisz</button>
      {state?.ok && <span className="text-sm text-emerald-600">Zapisano.</span>}
      {state?.error && <p role="alert" className="basis-full text-sm text-rose-600">{state.error}</p>}
    </form>
  );
}
