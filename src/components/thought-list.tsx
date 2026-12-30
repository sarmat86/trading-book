"use client";

import Link from "next/link";
import { useState } from "react";
import { setThoughtStarred } from "@/app/actions";
import { filterThoughts, type Thought, type ThoughtTag } from "@/lib/thoughts";
import { ThoughtBody } from "./thought-body";

/** The library with search, tag and star filters. Filters as you type. */
export function ThoughtList({ thoughts, tags }: { thoughts: Thought[]; tags: ThoughtTag[] }) {
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<number[]>([]);
  const [starredOnly, setStarredOnly] = useState(false);
  // A tag deleted in the meantime must not keep filtering.
  const tagIds = picked.filter((id) => tags.some((t) => t.id === id));
  const visible = filterThoughts(thoughts, { query, tagIds, starredOnly });
  const active = query.trim() !== "" || tagIds.length > 0 || starredOnly;

  if (thoughts.length === 0) {
    return (
      <p className="card p-6 text-center text-slate-500">
        Nie masz jeszcze żadnych myśli. <Link href="/thoughts/new" className="underline">Dodaj pierwszą</Link>, wklejając link do wpisu na X.
      </p>
    );
  }
  return (
    <>
      <div className="card space-y-3 p-4">
        <div className="flex flex-wrap items-center gap-4">
          <input type="search" className="input max-w-md" placeholder="Szukaj w treści, komentarzach i autorach"
            aria-label="Szukaj" value={query} onChange={(e) => setQuery(e.target.value)} />
          <label className="flex items-center gap-1.5 text-sm text-slate-600">
            <input type="checkbox" checked={starredOnly} onChange={(e) => setStarredOnly(e.target.checked)} /> tylko z gwiazdką
          </label>
          <span className="ml-auto text-sm text-slate-500" aria-live="polite">{visible.length} z {thoughts.length}</span>
        </div>
        {tags.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {tags.map((t) => {
              const on = tagIds.includes(t.id);
              return (
                <button key={t.id} type="button" aria-pressed={on}
                  onClick={() => setPicked(on ? tagIds.filter((x) => x !== t.id) : [...tagIds, t.id])}
                  className="rounded-full border px-2.5 py-1 text-xs font-medium"
                  style={on
                    ? { backgroundColor: t.color, borderColor: t.color, color: "white" }
                    : { borderColor: `${t.color}66`, color: t.color }}>
                  {t.name}
                </button>
              );
            })}
          </div>
        )}
        {active && (
          <button type="button" className="text-sm text-slate-500 hover:underline"
            onClick={() => { setQuery(""); setPicked([]); setStarredOnly(false); }}>
            Wyczyść filtry
          </button>
        )}
      </div>

      {visible.length === 0 ? (
        <p className="card p-6 text-center text-slate-500">Żadna myśl nie pasuje do tych filtrów.</p>
      ) : (
        <ul className="grid items-start gap-4 md:grid-cols-2">
          {visible.map((t) => (
            <li key={t.id} className="card min-w-0 p-4">
              <div className="float-right ml-2 flex items-center gap-1">
                <form action={setThoughtStarred}>
                  <input type="hidden" name="id" value={t.id} />
                  <input type="hidden" name="starred" value={String(!t.starred)} />
                  <button aria-label="Gwiazdka" aria-pressed={t.starred}
                    title={t.starred ? "Zdejmij gwiazdkę" : "Oznacz jako najważniejszą"}
                    className={`px-1 text-xl leading-none ${t.starred ? "text-amber-500" : "text-slate-300 hover:text-amber-300"}`}>
                    ★
                  </button>
                </form>
                <Link href={`/thoughts/${t.id}/edit`} className="btn-ghost">Edytuj</Link>
              </div>
              <ThoughtBody thought={t} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
