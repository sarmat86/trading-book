"use client";

import { deleteTrade } from "@/app/actions";

export function DeleteTradeButton({ id }: { id: number }) {
  return (
    <form action={deleteTrade}
      onSubmit={(e) => { if (!confirm("Usunąć to zagranie razem ze screenshotami?")) e.preventDefault(); }}>
      <input type="hidden" name="id" value={id} />
      <button className="btn-danger border border-rose-200 px-3 py-2">Usuń</button>
    </form>
  );
}
