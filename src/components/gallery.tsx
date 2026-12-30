"use client";

import { useEffect, useState } from "react";

/** Screenshot thumbnails that open full screen; arrows and Esc work while open. */
export function Gallery({ ids }: { ids: string[] }) {
  const [open, setOpen] = useState<number | null>(null);
  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
      if (e.key === "ArrowRight") setOpen((i) => (i === null ? i : (i + 1) % ids.length));
      if (e.key === "ArrowLeft") setOpen((i) => (i === null ? i : (i - 1 + ids.length) % ids.length));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, ids.length]);

  return (
    <>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {ids.map((id, i) => (
          <button key={id} type="button" onClick={() => setOpen(i)}
            className="overflow-hidden rounded-md border border-slate-200 hover:border-slate-400">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/screenshots/${id}`} alt={`Screenshot ${i + 1}`} loading="lazy" className="w-full" />
          </button>
        ))}
      </div>
      {open !== null && (
        <div role="dialog" aria-modal="true" onClick={() => setOpen(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/screenshots/${ids[open]}`} alt="" className="max-h-full max-w-full object-contain" />
          <span className="absolute top-3 right-4 text-sm text-white/70">
            {open + 1} / {ids.length} · Esc zamyka, strzałki przełączają
          </span>
        </div>
      )}
    </>
  );
}
