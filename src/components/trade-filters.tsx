"use client";

import Form from "next/form";
import Link from "next/link";
import { useRef } from "react";
import type { TradeFilter } from "@/lib/filters";
import type { TagGroupWithTags } from "@/lib/queries";

/** Filter bar. Plain GET form: the filter lives in the URL, so a view can be bookmarked. */
export function TradeFilters({ filter, instruments, tagGroups }: {
  filter: TradeFilter;
  instruments: { id: number; symbol: string }[];
  tagGroups: TagGroupWithTags[];
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const submit = () => formRef.current?.requestSubmit();
  const active =
    filter.tagIds.length > 0 || filter.instrumentId || filter.direction || filter.result || filter.from || filter.to || filter.minRating;

  return (
    <Form ref={formRef} action="/" className="card space-y-3 p-4" onChange={submit}>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-6">
        <div>
          <label className="label">Instrument</label>
          <select name="instrument" className="input" defaultValue={filter.instrumentId ?? ""}>
            <option value="">Wszystkie</option>
            {instruments.map((i) => <option key={i.id} value={i.id}>{i.symbol}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Kierunek</label>
          <select name="direction" className="input" defaultValue={filter.direction ?? ""}>
            <option value="">Oba</option>
            <option value="long">Long</option>
            <option value="short">Short</option>
          </select>
        </div>
        <div>
          <label className="label">Wynik</label>
          <select name="result" className="input" defaultValue={filter.result ?? ""}>
            <option value="">Każdy</option>
            <option value="win">Zysk</option>
            <option value="loss">Strata</option>
          </select>
        </div>
        <div>
          <label className="label">Ocena od</label>
          <select name="minRating" className="input" defaultValue={filter.minRating ?? ""}>
            <option value="">Dowolna</option>
            {[5, 4, 3, 2].map((n) => <option key={n} value={n}>{"★".repeat(n)}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Od</label>
          <input type="date" name="from" className="input" defaultValue={filter.from ?? ""} />
        </div>
        <div>
          <label className="label">Do</label>
          <input type="date" name="to" className="input" defaultValue={filter.to ?? ""} />
        </div>
      </div>

      {tagGroups.some((g) => g.tags.length > 0) && (
        <div className="space-y-2 border-t border-slate-100 pt-3">
          <div className="flex items-center gap-3">
            <span className="label mb-0">Tagi</span>
            <label className="flex items-center gap-1 text-xs text-slate-600">
              <input type="radio" name="tagMode" value="all" defaultChecked={filter.tagMode === "all"} /> wszystkie wybrane
            </label>
            <label className="flex items-center gap-1 text-xs text-slate-600">
              <input type="radio" name="tagMode" value="any" defaultChecked={filter.tagMode === "any"} /> dowolny z wybranych
            </label>
          </div>
          {tagGroups.filter((g) => g.tags.length > 0).map((g) => (
            <div key={g.id ?? "none"} className="flex flex-wrap items-center gap-1.5">
              <span className="w-24 shrink-0 text-xs text-slate-500">{g.name}</span>
              {g.tags.map((t) => (
                <label key={t.id} className="cursor-pointer">
                  <input type="checkbox" name="tag" value={t.id} defaultChecked={filter.tagIds.includes(t.id)} className="peer sr-only" />
                  <span
                    className="inline-block rounded-full border border-(--c) px-2.5 py-1 text-xs font-medium text-(--c) peer-checked:bg-(--c) peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-slate-400"
                    style={{ ["--c" as string]: t.color }}>
                    {t.name}
                  </span>
                </label>
              ))}
            </div>
          ))}
        </div>
      )}

      {active && (
        <div className="border-t border-slate-100 pt-3">
          <Link href="/" className="text-sm text-slate-500 hover:underline">Wyczyść filtry</Link>
        </div>
      )}
    </Form>
  );
}
