"use client";

import { formatMoney, formatNumber, formatPips, resultClass } from "@/lib/format";
import { legTotals, type Leg } from "@/lib/legs";
import { calcPips } from "@/lib/pips";
import { parseDecimal, type LegForm } from "@/lib/validation";

export type { LegForm };

export const emptyLeg = (openedAt = ""): LegForm => ({
  openedAt,
  closedAt: "",
  entryPrice: "",
  exitPrice: "",
  size: "",
  profit: "",
});

const num = (s: string) => {
  const v = parseDecimal(s);
  return typeof v === "number" ? v : null;
};

/** A part with usable numbers, for live totals; null while it is incomplete. */
function toLeg(l: LegForm): Leg | null {
  const entryPrice = num(l.entryPrice);
  const size = num(l.size);
  if (!l.openedAt || entryPrice == null || size == null || size <= 0) return null;
  return {
    openedAt: l.openedAt,
    closedAt: l.closedAt || null,
    entryPrice,
    exitPrice: num(l.exitPrice),
    size,
    profit: num(l.profit),
  };
}

/** Half of a size as text, keeping a Polish comma if the user typed one. */
function half(size: string) {
  const n = num(size);
  if (n == null) return size;
  const h = String(Number((n / 2).toFixed(8)));
  return size.includes(",") ? h.replace(".", ",") : h;
}

/**
 * Parts of one trade: each entry (the first one and every add-on) with its
 * own close and profit. A partial close is a part split off with "Podziel".
 */
export function LegsEditor({ legs, onChange, direction, pipSize, currency, errors }: {
  legs: LegForm[];
  onChange: (legs: LegForm[]) => void;
  direction: "long" | "short";
  pipSize: number | null;
  currency: string;
  errors: Record<string, string>;
}) {
  const set = (i: number, patch: Partial<LegForm>) => onChange(legs.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const remove = (i: number) => onChange(legs.filter((_, j) => j !== i));
  const split = (i: number) => {
    const l = legs[i];
    const h = half(l.size);
    // The split-off half is still open: its close is typed in separately.
    onChange([...legs.slice(0, i), { ...l, size: h }, { ...l, size: h, closedAt: "", exitPrice: "", profit: "" }, ...legs.slice(i + 1)]);
  };
  const add = () => onChange([...legs, emptyLeg(legs.at(-1)?.openedAt ?? "")]);

  const complete = legs.map(toLeg);
  const totals = complete.every((l) => l) && complete.length > 0 ? legTotals(complete as Leg[]) : null;
  const totalPips = totals && pipSize ? calcPips(direction, totals.entryPrice, totals.exitPrice, pipSize) : null;

  const err = (i: number, f: keyof LegForm) => errors[`legs.${i}.${f}`];
  const cls = (i: number, f: keyof LegForm) => (err(i, f) ? "input border-rose-400" : "input");

  return (
    <div className="space-y-3">
      <input type="hidden" name="legs" value={JSON.stringify(legs)} />
      {legs.map((l, i) => {
        const leg = complete[i];
        const pips = leg && pipSize ? calcPips(direction, leg.entryPrice, leg.exitPrice, pipSize) : null;
        const legErrors = (Object.keys(l) as (keyof LegForm)[]).map((f) => err(i, f)).filter(Boolean);
        return (
          <div key={i} className="rounded-md border border-slate-200 p-3">
            <div className="mb-2 flex items-center gap-2">
              <span className="text-sm font-medium">Część {i + 1}</span>
              <span className={`text-xs ${resultClass(pips)}`}>{pips != null && `${formatPips(pips)} pips`}</span>
              <span className="ml-auto flex gap-1">
                <button type="button" className="btn-ghost text-xs" onClick={() => split(i)}
                  title="Dzieli tę część na dwie połowy, np. gdy zamykasz część pozycji">
                  Podziel
                </button>
                {legs.length > 1 && (
                  <button type="button" className="btn-danger text-xs" onClick={() => remove(i)}>Usuń</button>
                )}
              </span>
            </div>
            <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
              <div>
                <label className="label" htmlFor={`leg-${i}-openedAt`}>Otwarcie</label>
                <input id={`leg-${i}-openedAt`} type="datetime-local" className={cls(i, "openedAt")} required
                  value={l.openedAt} onChange={(e) => set(i, { openedAt: e.target.value })} />
              </div>
              <div>
                <label className="label" htmlFor={`leg-${i}-entryPrice`}>Cena otwarcia</label>
                <input id={`leg-${i}-entryPrice`} inputMode="decimal" className={cls(i, "entryPrice")} required
                  value={l.entryPrice} onChange={(e) => set(i, { entryPrice: e.target.value })} />
              </div>
              <div>
                <label className="label" htmlFor={`leg-${i}-size`}>Wielkość (loty)</label>
                <input id={`leg-${i}-size`} inputMode="decimal" className={cls(i, "size")} required
                  value={l.size} onChange={(e) => set(i, { size: e.target.value })} />
              </div>
              <div>
                <label className="label" htmlFor={`leg-${i}-closedAt`}>Zamknięcie</label>
                <input id={`leg-${i}-closedAt`} type="datetime-local" className={cls(i, "closedAt")}
                  value={l.closedAt} onChange={(e) => set(i, { closedAt: e.target.value })} />
              </div>
              <div>
                <label className="label" htmlFor={`leg-${i}-exitPrice`}>Cena zamknięcia</label>
                <input id={`leg-${i}-exitPrice`} inputMode="decimal" className={cls(i, "exitPrice")}
                  value={l.exitPrice} onChange={(e) => set(i, { exitPrice: e.target.value })} />
              </div>
              <div>
                <label className="label" htmlFor={`leg-${i}-profit`}>Zysk ({currency})</label>
                <input id={`leg-${i}-profit`} inputMode="decimal" placeholder="np. -120,50"
                  className={`${cls(i, "profit")} ${resultClass(num(l.profit))}`}
                  value={l.profit} onChange={(e) => set(i, { profit: e.target.value })} />
              </div>
            </div>
            {legErrors.length > 0 && <p className="mt-2 text-xs text-rose-600">{legErrors.join(" ")}</p>}
          </div>
        );
      })}

      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <button type="button" className="btn-secondary" onClick={add}>+ Dodaj dokładkę</button>
        {errors.legs && <p className="text-sm text-rose-600">{errors.legs}</p>}
        {totals && legs.length > 1 && (
          <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
            <Total label="Łącznie" value={`${formatNumber(totals.size)} lot`} />
            <Total label="Śr. otwarcie" value={formatNumber(totals.entryPrice)} />
            <Total label="Śr. zamknięcie" value={formatNumber(totals.exitPrice)} />
            <Total label="Pipsy" value={formatPips(totalPips)} className={resultClass(totalPips)} />
            <Total label="Zysk" value={formatMoney(totals.profit, currency)} className={resultClass(totals.profit)} />
          </dl>
        )}
      </div>
    </div>
  );
}

function Total({ label, value, className = "" }: { label: string; value: string; className?: string }) {
  return (
    <div className="flex items-baseline gap-1.5">
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className={`font-semibold ${className}`}>{value}</dd>
    </div>
  );
}
