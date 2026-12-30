"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { saveTrade } from "@/app/actions";
import type { TagGroupWithTags } from "@/lib/queries";
import { legToForm } from "@/lib/validation";
import type { Leg } from "@/lib/legs";
import { ImageField, useImageField } from "./image-field";
import { emptyLeg, LegsEditor, type LegForm } from "./legs-editor";
import { TagPicker } from "./tag-picker";

type InstrumentOption = { id: number; symbol: string; name: string | null; pipSize: number };
type ExistingShot = { id: string };
export type TradeFormValues = {
  id: number;
  instrumentId: number;
  brokerId: number | null;
  direction: "long" | "short";
  legs: Leg[];
  rating: number | null;
  description: string | null;
  tagIds: number[];
  screenshots: ExistingShot[];
};

const numText = (n: number | null | undefined) => (n == null ? "" : String(n));

export function TradeForm({
  instruments, brokers, tagGroups, currency, trade, defaultOpenedAt = "", prefill, initialLegs, initialFiles,
}: {
  instruments: InstrumentOption[];
  brokers: { id: number; name: string }[];
  /** Pre-filled open time of a new trade's first entry, "YYYY-MM-DDTHH:mm". */
  defaultOpenedAt?: string;
  tagGroups: TagGroupWithTags[];
  currency: string;
  trade?: TradeFormValues;
  /** Starting values of a new trade, e.g. read from a screenshot. */
  prefill?: { instrumentId: number | null; brokerId: number | null; direction: "long" | "short" | null };
  /** Parts to start with instead of the trade's saved ones. */
  initialLegs?: LegForm[];
  /** New screenshots already added, e.g. the one the trade was read from. */
  initialFiles?: File[];
}) {
  const [state, formAction, pending] = useActionState(saveTrade, null);
  const errors = state?.errors ?? {};

  const [instrumentId, setInstrumentId] = useState(numText(trade?.instrumentId ?? prefill?.instrumentId));
  // A new trade starts with the only broker, when there is just one.
  const [brokerId, setBrokerId] = useState(
    trade
      ? numText(trade.brokerId)
      : prefill?.brokerId
        ? String(prefill.brokerId)
        : brokers.length === 1 ? String(brokers[0].id) : "",
  );
  const [direction, setDirection] = useState<"long" | "short">(trade?.direction ?? prefill?.direction ?? "long");
  const [legs, setLegs] = useState<LegForm[]>(() =>
    initialLegs?.length
      ? initialLegs
      : trade?.legs.length ? trade.legs.map(legToForm) : [emptyLeg(defaultOpenedAt)],
  );
  const [rating, setRating] = useState<number | null>(trade?.rating ?? null);
  const [description, setDescription] = useState(trade?.description ?? "");
  const [tagIds, setTagIds] = useState<number[]>(trade?.tagIds ?? []);
  const images = useImageField(initialFiles);

  const instrument = instruments.find((i) => String(i.id) === instrumentId);

  const submit = (fd: FormData) => {
    images.appendTo(fd);
    return formAction(fd);
  };

  const field = (name: string) => (errors[name] ? "input border-rose-400" : "input");
  const err = (name: string) => errors[name] && <p className="mt-1 text-xs text-rose-600">{errors[name]}</p>;

  return (
    <form action={submit} className="space-y-6">
      {trade && <input type="hidden" name="id" value={trade.id} />}

      <section className="card grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2">
          <label className="label" htmlFor="instrumentId">Instrument</label>
          <select id="instrumentId" name="instrumentId" className={field("instrumentId")} required
            value={instrumentId} onChange={(e) => setInstrumentId(e.target.value)}>
            <option value="">Wybierz…</option>
            {instruments.map((i) => (
              <option key={i.id} value={i.id}>{i.symbol}{i.name ? ` · ${i.name}` : ""}</option>
            ))}
          </select>
          {instruments.length === 0 && (
            <p className="mt-1 text-xs text-slate-500">
              Najpierw <Link className="underline" href="/instruments">dodaj instrument</Link>.
            </p>
          )}
          {err("instrumentId")}
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="brokerId">Broker</label>
          <select id="brokerId" name="brokerId" className={field("brokerId")}
            value={brokerId} onChange={(e) => setBrokerId(e.target.value)}>
            <option value="">—</option>
            {brokers.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>
          {brokers.length === 0 && (
            <p className="mt-1 text-xs text-slate-500">
              Brokerów dodasz w zakładce <Link className="underline" href="/brokers">Brokerzy</Link>.
            </p>
          )}
          {err("brokerId")}
        </div>
        <div className="sm:col-span-2">
          <span className="label">Kierunek</span>
          <input type="hidden" name="direction" value={direction} />
          <div className="grid grid-cols-2 gap-2">
            {(["long", "short"] as const).map((d) => (
              <button key={d} type="button" aria-pressed={direction === d} onClick={() => setDirection(d)}
                className={`btn border ${direction === d
                  ? d === "long" ? "border-emerald-600 bg-emerald-600 text-white" : "border-rose-600 bg-rose-600 text-white"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"}`}>
                {d === "long" ? "Long (kupno)" : "Short (sprzedaż)"}
              </button>
            ))}
          </div>
        </div>

        <div className="sm:col-span-2">
          <span className="label">Ocena</span>
          <input type="hidden" name="rating" value={rating ?? ""} />
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" onClick={() => setRating(rating === n ? null : n)}
                aria-label={`Ocena ${n}`} aria-pressed={rating === n}
                className={`text-2xl leading-none ${rating != null && n <= rating ? "text-amber-500" : "text-slate-300 hover:text-amber-300"}`}>
                ★
              </button>
            ))}
            {rating != null && <button type="button" className="btn-ghost ml-2 text-xs" onClick={() => setRating(null)}>wyczyść</button>}
          </div>
          {err("rating")}
        </div>
      </section>

      <section className="card space-y-3 p-4">
        <div>
          <h2 className="font-medium">Wejścia i zamknięcia</h2>
          <p className="text-xs text-slate-500">
            Każda dokładka to osobna część z własną ceną, wielkością i zyskiem. Gdy zamykasz część pozycji, kliknij
            „Podziel” i wpisz zamknięcie tylko w jednej z połówek. Zysk całego zagrania to suma części.
          </p>
        </div>
        <LegsEditor legs={legs} onChange={setLegs} direction={direction} pipSize={instrument?.pipSize ?? null}
          currency={currency} errors={errors} />
      </section>

      <section className="card space-y-3 p-4">
        <h2 className="font-medium">Tagi</h2>
        <TagPicker groups={tagGroups} selected={tagIds} onChange={setTagIds} />
      </section>

      <section className="card space-y-3 p-4">
        <label className="font-medium" htmlFor="description">Opis</label>
        <textarea id="description" name="description" rows={6} className="input"
          placeholder="Dlaczego wszedłeś, co się wydarzyło, czego się nauczyłeś…"
          value={description} onChange={(e) => setDescription(e.target.value)} />
      </section>

      <section className="card space-y-3 p-4">
        <h2 className="font-medium">Screenshoty</h2>
        <ImageField field={images} existing={trade?.screenshots ?? []} />
      </section>

      <div className="flex items-center gap-3">
        <button className="btn-primary" disabled={pending}>
          {pending ? "Zapisywanie…" : trade ? "Zapisz zmiany" : "Zapisz zagranie"}
        </button>
        <Link href={trade ? `/trades/${trade.id}` : "/"} className="btn-secondary">Anuluj</Link>
        {state?.error && <p role="alert" className="text-sm text-rose-600">{state.error}</p>}
      </div>
    </form>
  );
}
