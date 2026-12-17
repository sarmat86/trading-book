"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { useSearchParams } from "next/navigation";
import { addInstrumentFromImport, readScreenshot } from "@/app/actions";
import { INSTRUMENT_TYPES, type InstrumentType } from "@/db/schema";
import { formatDateTime, formatMoney, formatNumber, INSTRUMENT_TYPE_LABELS, resultClass } from "@/lib/format";
import { defaultPipSize } from "@/lib/pips";
import type { TagGroupWithTags } from "@/lib/queries";
import { applyToLegs, legFromRead, type ImportResult, type ImportTrade } from "@/lib/screenshot-import";
import { ALLOWED_IMAGE_TYPES } from "@/lib/validation";
import { TradeForm } from "./trade-form";

type InstrumentOption = { id: number; symbol: string; name: string | null; pipSize: number };
type Ready = Exclude<ImportResult, { error: string }>;

const MAX_BYTES = 5 * 1024 * 1024;

/**
 * Paste a broker's position screenshot, let Claude read it, then check the
 * pre-filled trade form and save. The screenshot is attached to the trade.
 */
export function ScreenshotImport({ instruments: initialInstruments, brokers, tagGroups, currency }: {
  instruments: InstrumentOption[];
  brokers: { id: number; name: string }[];
  tagGroups: TagGroupWithTags[];
  currency: string;
}) {
  // "?do=12": opened from trade 12's page, so the screenshot is an add-on to it.
  const doParam = Number(useSearchParams().get("do"));
  const toTradeId = Number.isInteger(doParam) && doParam > 0 ? doParam : null;
  const [instruments, setInstruments] = useState(initialInstruments);
  const [file, setFile] = useState<{ file: File; url: string } | null>(null);
  const [result, setResult] = useState<Ready | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reading, startReading] = useTransition();
  // Where the screenshot goes: "new" or the id of an open trade to add it to.
  const [target, setTarget] = useState<string>("new");
  const [addedInstrumentId, setAddedInstrumentId] = useState<number | null>(null);

  const read = useCallback((f: File) => {
    if (!ALLOWED_IMAGE_TYPES[f.type]) return setError("Dozwolone są obrazy PNG, JPG, WEBP i GIF.");
    if (f.size > MAX_BYTES) return setError("Zrzut jest większy niż 5 MB.");
    const named = f.name ? f : new File([f], `xstation-${Date.now()}.png`, { type: f.type });
    setFile((old) => {
      if (old) URL.revokeObjectURL(old.url);
      return { file: named, url: URL.createObjectURL(named) };
    });
    setError(null);
    setResult(null);
    startReading(async () => {
      const fd = new FormData();
      fd.append("image", named);
      if (toTradeId) fd.append("tradeId", String(toTradeId));
      const res = await readScreenshot(fd);
      if ("error" in res) return setError(res.error);
      setResult(res);
      // An add-on goes to the newest open trade on the same side by default.
      setTarget(res.candidates[0] ? String(res.candidates[0].id) : "new");
    });
  }, [toTradeId]);

  // Ctrl+V reads a screenshot from the clipboard until one has been read;
  // after that the form below takes pasted images as extra screenshots.
  useEffect(() => {
    if (result) return;
    const onPaste = (e: ClipboardEvent) => {
      const image = [...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith("image/"));
      if (image) {
        e.preventDefault();
        read(image);
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [read, result]);

  const reset = () => {
    if (file) URL.revokeObjectURL(file.url);
    setFile(null);
    setResult(null);
    setError(null);
    setAddedInstrumentId(null);
  };

  if (!result) {
    return (
      <div className="space-y-3">
        <label
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); if (e.dataTransfer.files[0]) read(e.dataTransfer.files[0]); }}
          className="card flex cursor-pointer flex-col items-center justify-center gap-2 border-2 border-dashed px-4 py-16 text-center text-slate-500 hover:border-slate-400 hover:bg-slate-50">
          {reading ? (
            <span className="text-slate-700">Claude odczytuje zrzut…</span>
          ) : (
            <>
              <span className="text-base text-slate-700">Wklej zrzut „Szczegóły pozycji” z xStation (Ctrl+V)</span>
              <span className="text-sm">albo przeciągnij go tutaj, albo kliknij, żeby wybrać plik.</span>
            </>
          )}
          <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="sr-only" disabled={reading}
            onChange={(e) => { if (e.target.files?.[0]) read(e.target.files[0]); e.target.value = ""; }} />
        </label>
        {file && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={file.url} alt="Wklejony zrzut" className="max-h-64 rounded-md border border-slate-200" />
        )}
        {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
      </div>
    );
  }

  const { read: r } = result;
  const instrumentId = result.instrumentId ?? addedInstrumentId;
  const chosen: ImportTrade | null =
    result.existing ?? result.candidates.find((t) => String(t.id) === target) ?? null;
  const applied = chosen ? applyToLegs(chosen.legs, r) : null;

  return (
    <div className="space-y-6">
      <section className="card flex flex-col gap-4 p-4 sm:flex-row">
        {file && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={file.url} alt="Zrzut pozycji" className="max-h-48 self-start rounded-md border border-slate-200" />
        )}
        <div className="flex-1 space-y-3 text-sm">
          <div className="flex items-start justify-between gap-2">
            <h2 className="font-medium">Odczytano ze zrzutu</h2>
            <button type="button" className="btn-secondary text-xs" onClick={reset}>Wczytaj inny zrzut</button>
          </div>
          <ReadSummary result={result} currency={currency} />
          {result.existing ? (
            <p className="rounded-md bg-sky-50 px-3 py-2 text-sky-900">
              Pozycja {r.positionId} jest już w zagraniu nr {result.existing.id}.{" "}
              {applied?.mode === "close"
                ? "Uzupełniam jej zamknięcie i zysk."
                : "Odświeżam jej dane wartościami ze zrzutu."}
            </p>
          ) : (
            <fieldset className="space-y-1">
              <legend className="label">Zapisz jako</legend>
              <Choice value="new" target={target} setTarget={setTarget} label="Nowe zagranie" />
              {result.candidates.map((t) => (
                <Choice key={t.id} value={String(t.id)} target={target} setTarget={setTarget}
                  label={`Dokładka do zagrania nr ${t.id} (${t.symbol}, otwarte ${formatDateTime(t.openedAt)}, części: ${t.legs.length})`} />
              ))}
            </fieldset>
          )}
          {chosen && !result.existing && (chosen.direction !== r.direction || (instrumentId != null && chosen.instrumentId !== instrumentId)) && (
            <p className="rounded-md bg-amber-50 px-3 py-2 text-amber-900">
              Uwaga: zrzut pokazuje inny instrument albo kierunek niż zagranie nr {chosen.id}. Dokładka przyjmie instrument i kierunek zagrania.
            </p>
          )}
        </div>
      </section>

      {!instrumentId && (
        <NewInstrument symbol={r.symbol ?? ""} type={r.instrumentType}
          onAdded={(i) => {
            setInstruments((list) => [...list, { ...i, name: null }].sort((a, b) => a.symbol.localeCompare(b.symbol)));
            setAddedInstrumentId(i.id);
          }} />
      )}

      <TradeForm
        key={`${chosen?.id ?? "new"}-${instrumentId ?? ""}`}
        instruments={instruments}
        brokers={brokers}
        tagGroups={tagGroups}
        currency={currency}
        trade={chosen ? { ...chosen, legs: [] } : undefined}
        prefill={chosen ? undefined : { instrumentId, brokerId: result.brokerId, direction: r.direction }}
        initialLegs={applied ? applied.legs : [legFromRead(r)]}
        initialFiles={file ? [file.file] : []}
      />
    </div>
  );
}

function Choice({ value, target, setTarget, label }: { value: string; target: string; setTarget: (v: string) => void; label: string }) {
  return (
    <label className="flex items-center gap-2">
      <input type="radio" name="importTarget" checked={target === value} onChange={() => setTarget(value)} />
      {label}
    </label>
  );
}

function ReadSummary({ result, currency }: { result: Ready; currency: string }) {
  const r = result.read;
  const item = (label: string, value: React.ReactNode, className = "") => (
    <div>
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className={`font-medium ${className}`}>{value ?? "—"}</dd>
    </div>
  );
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-4">
      {item("Instrument", r.symbol)}
      {item("Kierunek", r.direction === "long" ? "Long (kupno)" : r.direction === "short" ? "Short (sprzedaż)" : null)}
      {item("Wolumen", r.volume != null ? formatNumber(r.volume) : null)}
      {item("Nr pozycji", r.positionId)}
      {item("Otwarcie", r.openedAt ? `${formatNumber(r.openPrice)} · ${formatDateTime(r.openedAt)}` : formatNumber(r.openPrice))}
      {item("Zamknięcie", r.closed ? `${formatNumber(r.closePrice)} · ${formatDateTime(r.closedAt)}` : "otwarta")}
      {item("Zysk", r.profit != null ? formatMoney(r.profit, currency) : null, resultClass(r.profit))}
    </dl>
  );
}

/** Short form for a symbol that is not on the instrument list yet. */
function NewInstrument({ symbol: initialSymbol, type: initialType, onAdded }: {
  symbol: string;
  type: InstrumentType | null;
  onAdded: (i: { id: number; symbol: string; pipSize: number }) => void;
}) {
  const [symbol, setSymbol] = useState(initialSymbol);
  const [type, setType] = useState<InstrumentType>(initialType ?? "other");
  const [pipSize, setPipSize] = useState(String(defaultPipSize(initialType ?? "other", initialSymbol)));
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const add = () =>
    start(async () => {
      const fd = new FormData();
      fd.append("symbol", symbol);
      fd.append("type", type);
      fd.append("contractKind", "cfd");
      fd.append("pipSize", pipSize);
      const res = await addInstrumentFromImport(fd);
      if ("error" in res) setError(res.error);
      else onAdded(res);
    });

  return (
    <section className="card space-y-3 border-amber-300 bg-amber-50 p-4">
      <p className="text-sm text-amber-900">
        {initialSymbol
          ? <>Instrumentu <b>{initialSymbol}</b> nie ma na liście. Sprawdź dane i dodaj go, albo wybierz inny w formularzu.</>
          : "Nie udało się odczytać instrumentu. Wybierz go w formularzu albo dodaj nowy."}
      </p>
      <div className="grid gap-3 sm:grid-cols-4">
        <div>
          <label className="label" htmlFor="ni-symbol">Symbol</label>
          <input id="ni-symbol" className="input" value={symbol} onChange={(e) => setSymbol(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="ni-type">Typ</label>
          <select id="ni-type" className="input" value={type} onChange={(e) => {
            const t = e.target.value as InstrumentType;
            setType(t);
            setPipSize(String(defaultPipSize(t, symbol)));
          }}>
            {INSTRUMENT_TYPES.map((t) => <option key={t} value={t}>{INSTRUMENT_TYPE_LABELS[t] ?? t}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="ni-pip">Wielkość pipsa</label>
          <input id="ni-pip" className="input" inputMode="decimal" value={pipSize} onChange={(e) => setPipSize(e.target.value)} />
        </div>
        <div className="flex items-end">
          <button type="button" className="btn-primary w-full" disabled={pending || !symbol.trim()} onClick={add}>
            {pending ? "Dodawanie…" : "Dodaj instrument"}
          </button>
        </div>
      </div>
      {error && <p className="text-sm text-rose-600">{error}</p>}
    </section>
  );
}
