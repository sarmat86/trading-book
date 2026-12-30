"use client";

import { useActionState, useEffect, useState } from "react";
import { deleteThoughtTag, saveThoughtTag } from "@/app/actions";
import type { ThoughtTagRow } from "@/lib/queries";
import { TagChip } from "./tag-chip";
import { ColorPicker, TAG_PALETTE } from "./tag-forms";

export function ThoughtTagForm({ tag, onDone }: { tag?: ThoughtTagRow; onDone?: () => void }) {
  const [state, action, pending] = useActionState(saveThoughtTag, null);
  const [color, setColor] = useState(tag?.color ?? TAG_PALETTE[0]);
  useEffect(() => {
    if (state?.ok) onDone?.();
  }, [state, onDone]);
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      {tag && <input type="hidden" name="id" value={tag.id} />}
      <input name="name" className="input w-56" placeholder="np. psychologia, ryzyko, wejścia" aria-label="Nazwa tagu" required defaultValue={tag?.name} />
      <input type="hidden" name="color" value={color} />
      <ColorPicker color={color} onChange={setColor} />
      <button className="btn-secondary" disabled={pending}>{tag ? "Zapisz" : "Dodaj tag"}</button>
      {onDone && <button type="button" className="btn-ghost" onClick={onDone}>Anuluj</button>}
      {state?.error && <p role="alert" className="basis-full text-sm text-rose-600">{state.error}</p>}
    </form>
  );
}

export function ThoughtTagItem({ tag }: { tag: ThoughtTagRow }) {
  const [editing, setEditing] = useState(false);
  if (editing) return <li className="py-2"><ThoughtTagForm tag={tag} onDone={() => setEditing(false)} /></li>;
  return (
    <li className="flex items-center gap-3 py-1.5">
      <TagChip name={tag.name} color={tag.color} />
      <span className="text-xs text-slate-400">liczba myśli: {tag.thoughtCount}</span>
      <span className="ml-auto flex gap-1">
        <button className="btn-ghost" onClick={() => setEditing(true)}>Edytuj</button>
        <form action={deleteThoughtTag}
          onSubmit={(e) => {
            if (tag.thoughtCount > 0 && !confirm(`Usunąć tag „${tag.name}”? Myśli zostaną, ale bez tego tagu.`)) e.preventDefault();
          }}>
          <input type="hidden" name="id" value={tag.id} />
          <button className="btn-danger">Usuń</button>
        </form>
      </span>
    </li>
  );
}
