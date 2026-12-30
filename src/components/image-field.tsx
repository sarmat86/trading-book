"use client";

import { useCallback, useEffect, useState } from "react";
import { ALLOWED_IMAGE_TYPES, MAX_SCREENSHOT_BYTES } from "@/lib/validation";

/** State of a form's images: new files to add and saved ones to remove. */
export function useImageField(initialFiles?: File[]) {
  const [files, setFiles] = useState<{ file: File; url: string }[]>(() =>
    (initialFiles ?? []).map((file) => ({ file, url: URL.createObjectURL(file) })),
  );
  const [error, setError] = useState<string | null>(null);
  const [removed, setRemoved] = useState<string[]>([]);

  const add = useCallback((list: Iterable<File>) => {
    const ok: File[] = [];
    for (const f of list) {
      if (!ALLOWED_IMAGE_TYPES[f.type]) setError(`${f.name || "Plik"}: dozwolone są obrazy PNG, JPG, WEBP i GIF.`);
      else if (f.size > MAX_SCREENSHOT_BYTES) setError(`${f.name}: plik większy niż 15 MB.`);
      else ok.push(f.name ? f : new File([f], `screenshot-${Date.now()}.png`, { type: f.type }));
    }
    if (ok.length) {
      setError(null);
      setFiles((prev) => [...prev, ...ok.map((file) => ({ file, url: URL.createObjectURL(file) }))]);
    }
  }, []);

  // Ctrl+V anywhere on the page adds a screenshot from the clipboard.
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const images = [...(e.clipboardData?.files ?? [])].filter((f) => f.type.startsWith("image/"));
      if (images.length) {
        e.preventDefault();
        add(images);
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [add]);

  return {
    files,
    error,
    removed,
    add,
    drop: (url: string) => {
      URL.revokeObjectURL(url);
      setFiles((fs) => fs.filter((x) => x.url !== url));
    },
    toggleRemoved: (id: string) => setRemoved((r) => (r.includes(id) ? r.filter((x) => x !== id) : [...r, id])),
    appendTo: (fd: FormData) => {
      for (const f of files) fd.append("screenshots", f.file);
      for (const id of removed) fd.append("removeScreenshot", id);
    },
  };
}

/** Drop zone and previews for a form's images. */
export function ImageField({ field, existing }: {
  field: ReturnType<typeof useImageField>;
  existing: { id: string }[];
}) {
  return (
    <>
      <label
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); field.add(e.dataTransfer.files); }}
        className="flex cursor-pointer flex-col items-center justify-center rounded-md border-2 border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-500 hover:border-slate-400 hover:bg-slate-50">
        <span>Przeciągnij obrazy tutaj, wklej ze schowka (Ctrl+V) albo kliknij, żeby wybrać pliki.</span>
        <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple className="sr-only"
          onChange={(e) => { if (e.target.files) field.add(e.target.files); e.target.value = ""; }} />
      </label>
      {field.error && <p className="text-sm text-rose-600">{field.error}</p>}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {existing.map((s) => {
          const isRemoved = field.removed.includes(s.id);
          return (
            <figure key={s.id} className={`relative overflow-hidden rounded-md border border-slate-200 ${isRemoved ? "opacity-30" : ""}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/screenshots/${s.id}`} alt="" className="aspect-video w-full object-cover" />
              <button type="button" className="absolute top-1 right-1 rounded bg-white/90 px-2 py-0.5 text-xs shadow"
                onClick={() => field.toggleRemoved(s.id)}>
                {isRemoved ? "Przywróć" : "Usuń"}
              </button>
            </figure>
          );
        })}
        {field.files.map((f) => (
          <FilePreview key={f.url} name={f.file.name} url={f.url} onRemove={() => field.drop(f.url)} />
        ))}
      </div>
    </>
  );
}

function FilePreview({ name, url, onRemove }: { name: string; url: string; onRemove: () => void }) {
  return (
    <figure className="relative overflow-hidden rounded-md border border-emerald-300">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt={name} className="aspect-video w-full object-cover" />
      <span className="absolute bottom-1 left-1 rounded bg-emerald-600 px-1.5 text-[10px] text-white">nowy</span>
      <button type="button" className="absolute top-1 right-1 rounded bg-white/90 px-2 py-0.5 text-xs shadow" onClick={onRemove}>
        Usuń
      </button>
    </figure>
  );
}
