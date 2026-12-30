"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { deleteTag, deleteTagGroup, moveTagGroup, saveTag, saveTagGroup, setTagArchived } from "@/app/actions";
import type { TagRow } from "@/lib/queries";
import { formatPoints } from "@/lib/format";
import { TagChip } from "./tag-chip";

export const TAG_PALETTE = ["#2563eb", "#16a34a", "#dc2626", "#d97706", "#7c3aed", "#0891b2", "#db2777", "#64748b"];

type Group = { id: number | null; name: string };

export function ColorPicker({ color, onChange }: { color: string; onChange: (color: string) => void }) {
  return (
    <span className="flex gap-1" role="radiogroup" aria-label="Kolor">
      {TAG_PALETTE.map((c) => (
        <button key={c} type="button" role="radio" aria-checked={color === c} onClick={() => onChange(c)}
          className={`h-5 w-5 rounded-full ${color === c ? "ring-2 ring-slate-900 ring-offset-1" : ""}`}
          style={{ backgroundColor: c }} title={c} />
      ))}
    </span>
  );
}

export function TagForm({ groupId, groups, tag, onDone }: {
  groupId: number | null;
  groups: Group[];
  tag?: TagRow;
  onDone?: () => void;
}) {
  const [state, action, pending] = useActionState(saveTag, null);
  const formRef = useRef<HTMLFormElement>(null);
  const [color, setColor] = useState(tag?.color ?? TAG_PALETTE[0]);
  useEffect(() => {
    if (!state?.ok) return;
    if (onDone) onDone();
    else formRef.current?.reset();
  }, [state, onDone]);

  return (
    <form ref={formRef} action={action} className="flex flex-wrap items-center gap-2">
      {tag && <input type="hidden" name="id" value={tag.id} />}
      <input name="name" className="input w-44" placeholder="Nowy tag" required defaultValue={tag?.name} />
      <input name="points" type="number" step={1} min={-100} max={100} className="input w-20" placeholder="pkt"
        title="Punkty tagu: ujemne za błędy, dodatnie za dobre nawyki" aria-label="Punkty"
        defaultValue={tag && tag.points !== 0 ? tag.points : undefined} />
      <input type="hidden" name="color" value={color} />
      <ColorPicker color={color} onChange={setColor} />
      {tag ? (
        <select name="groupId" className="input w-40" defaultValue={tag.groupId ?? ""}>
          {groups.map((g) => (
            <option key={g.id ?? "none"} value={g.id ?? ""}>{g.name}</option>
          ))}
        </select>
      ) : (
        <input type="hidden" name="groupId" value={groupId ?? ""} />
      )}
      <button className="btn-secondary" disabled={pending}>{tag ? "Zapisz" : "Dodaj"}</button>
      {onDone && <button type="button" className="btn-ghost" onClick={onDone}>Anuluj</button>}
      {state?.error && <p role="alert" className="basis-full text-sm text-rose-600">{state.error}</p>}
    </form>
  );
}

export function TagItem({ tag, groups }: { tag: TagRow; groups: Group[] }) {
  const [editing, setEditing] = useState(false);
  if (editing) {
    return (
      <li className="py-2">
        <TagForm groupId={tag.groupId} groups={groups} tag={tag} onDone={() => setEditing(false)} />
      </li>
    );
  }
  return (
    <li className={`flex items-center gap-3 py-1.5 ${tag.archived ? "opacity-50" : ""}`}>
      <TagChip name={tag.name} color={tag.color} />
      <span className={`w-12 text-xs font-medium ${tag.points > 0 ? "text-emerald-600" : tag.points < 0 ? "text-rose-600" : "text-slate-400"}`}>
        {formatPoints(tag.points)} pkt
      </span>
      <span className="text-xs text-slate-400">{tag.tradeCount} zagrań</span>
      <span className="ml-auto flex gap-1">
        <button className="btn-ghost" onClick={() => setEditing(true)}>Edytuj</button>
        <form action={setTagArchived}>
          <input type="hidden" name="id" value={tag.id} />
          <input type="hidden" name="archived" value={String(!tag.archived)} />
          <button className="btn-ghost">{tag.archived ? "Przywróć" : "Archiwizuj"}</button>
        </form>
        {tag.tradeCount === 0 && (
          <form action={deleteTag}>
            <input type="hidden" name="id" value={tag.id} />
            <button className="btn-danger">Usuń</button>
          </form>
        )}
      </span>
    </li>
  );
}

export function GroupForm({ group, onDone }: { group?: { id: number; name: string }; onDone?: () => void }) {
  const [state, action, pending] = useActionState(saveTagGroup, null);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!state?.ok) return;
    if (onDone) onDone();
    else formRef.current?.reset();
  }, [state, onDone]);
  return (
    <form ref={formRef} action={action} className="flex flex-wrap items-center gap-2">
      {group && <input type="hidden" name="id" value={group.id} />}
      <input name="name" className="input w-56" placeholder="np. Setup, Błąd, Emocje" required defaultValue={group?.name} />
      <button className={group ? "btn-secondary" : "btn-primary"} disabled={pending}>
        {group ? "Zapisz" : "Dodaj grupę"}
      </button>
      {onDone && <button type="button" className="btn-ghost" onClick={onDone}>Anuluj</button>}
      {state?.error && <p role="alert" className="basis-full text-sm text-rose-600">{state.error}</p>}
    </form>
  );
}

export function GroupHeader({ group, isFirst, isLast }: {
  group: { id: number | null; name: string; tagCount: number };
  isFirst: boolean;
  isLast: boolean;
}) {
  const [editing, setEditing] = useState(false);
  if (group.id === null) return <h2 className="font-medium text-slate-500">{group.name}</h2>;
  const id = group.id;
  if (editing) return <GroupForm group={{ id, name: group.name }} onDone={() => setEditing(false)} />;
  return (
    <div className="flex items-center gap-2">
      <h2 className="font-medium">{group.name}</h2>
      <span className="ml-auto flex gap-1">
        {!isFirst && (
          <form action={moveTagGroup}>
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="dir" value="up" />
            <button className="btn-ghost" title="Przesuń wyżej">↑</button>
          </form>
        )}
        {!isLast && (
          <form action={moveTagGroup}>
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="dir" value="down" />
            <button className="btn-ghost" title="Przesuń niżej">↓</button>
          </form>
        )}
        <button className="btn-ghost" onClick={() => setEditing(true)}>Zmień nazwę</button>
        <form action={deleteTagGroup}
          onSubmit={(e) => {
            if (group.tagCount > 0 && !confirm(`Usunąć grupę „${group.name}”? Jej tagi zostaną, ale bez grupy.`)) e.preventDefault();
          }}>
          <input type="hidden" name="id" value={id} />
          <button className="btn-danger">Usuń grupę</button>
        </form>
      </span>
    </div>
  );
}
