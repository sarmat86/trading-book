"use client";

import { formatPoints, resultClass } from "@/lib/format";
import type { TagGroupWithTags } from "@/lib/queries";

/** Toggleable tag chips, grouped. Renders hidden `tagIds` inputs for the form. */
export function TagPicker({ groups, selected, onChange }: {
  groups: TagGroupWithTags[];
  selected: number[];
  onChange: (ids: number[]) => void;
}) {
  const toggle = (id: number) =>
    onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  const visible = groups.filter((g) => g.tags.length > 0);
  const score = groups.flatMap((g) => g.tags).filter((t) => selected.includes(t.id)).reduce((s, t) => s + t.points, 0);
  if (visible.length === 0) {
    return <p className="text-sm text-slate-500">Nie masz jeszcze tagów. Dodasz je w zakładce Tagi.</p>;
  }
  return (
    <div className="space-y-2">
      {selected.map((id) => (
        <input key={id} type="hidden" name="tagIds" value={id} />
      ))}
      {visible.map((g) => (
        <div key={g.id ?? "none"} className="flex flex-wrap items-center gap-1.5">
          <span className="w-24 shrink-0 text-xs text-slate-500">{g.name}</span>
          {g.tags.map((t) => {
            const on = selected.includes(t.id);
            return (
              <button key={t.id} type="button" aria-pressed={on} onClick={() => toggle(t.id)}
                className="rounded-full border px-2.5 py-1 text-xs font-medium"
                style={on
                  ? { backgroundColor: t.color, borderColor: t.color, color: "white" }
                  : { borderColor: `${t.color}66`, color: t.color }}>
                {t.name}
                {t.points !== 0 && <span className="ml-1 opacity-70">{formatPoints(t.points)}</span>}
              </button>
            );
          })}
        </div>
      ))}
      <p className="text-sm text-slate-500">
        Punkty tagów: <span className={`font-semibold ${resultClass(score)}`}>{formatPoints(score)}</span>
      </p>
    </div>
  );
}
