"use client";

import Link from "next/link";
import { useActionState, useState, useTransition } from "react";
import { deleteThought, loadXPost, saveThought, saveThoughtTag } from "@/app/actions";
import type { Thought, ThoughtTag } from "@/lib/thoughts";
import { parseXUrl } from "@/lib/x-post";
import { ImageField, useImageField } from "./image-field";
import { TAG_PALETTE } from "./tag-forms";

/** Adds or edits a thought. Pasting a link to a post fills in the rest. */
export function ThoughtForm({ tags, thought }: { tags: ThoughtTag[]; thought?: Thought }) {
  const [state, formAction, pending] = useActionState(saveThought, null);
  const errors = state?.errors ?? {};
  const [url, setUrl] = useState(thought?.url ?? "");
  const [author, setAuthor] = useState(thought?.author ?? "");
  const [handle, setHandle] = useState(thought?.handle ?? "");
  const [postedOn, setPostedOn] = useState(thought?.postedOn ?? "");
  const [text, setText] = useState(thought?.text ?? "");
  const [comment, setComment] = useState(thought?.comment ?? "");
  const [starred, setStarred] = useState(thought?.starred ?? false);
  const [tagIds, setTagIds] = useState<number[]>(thought?.tags.map((t) => t.id) ?? []);
  const images = useImageField();

  const [loading, startLoading] = useTransition();
  const [loadError, setLoadError] = useState<{ error: string; existingId?: number } | null>(null);
  const [hint, setHint] = useState<string | null>(null);

  const load = (link: string) =>
    startLoading(async () => {
      setLoadError(null);
      setHint(null);
      const res = await loadXPost(link, thought?.id ?? null);
      if ("error" in res) return setLoadError(res);
      const { post } = res;
      setUrl(post.url);
      setAuthor(post.author);
      setHandle(post.handle);
      setPostedOn(post.postedOn ?? "");
      setText(post.text);
      setHint(
        [
          post.truncated && "X uciął ten wpis, bo jest długi. Wklej resztę treści poniżej.",
          post.hasMedia && "Wpis ma obraz lub film, którego X nie przekazuje. Możesz dołączyć zrzut ekranu.",
        ].filter(Boolean).join(" ") || null,
      );
    });

  const submit = (fd: FormData) => {
    images.appendTo(fd);
    return formAction(fd);
  };
  const err = (name: string) => errors[name] && <p className="mt-1 text-xs text-rose-600">{errors[name]}</p>;

  return (
    <div className="max-w-3xl space-y-6">
      <form action={submit} className="space-y-6">
        {thought && <input type="hidden" name="id" value={thought.id} />}
        <input type="hidden" name="starred" value={String(starred)} />
        {tagIds.map((id) => <input key={id} type="hidden" name="tagIds" value={id} />)}

        <section className="card space-y-4 p-4">
          <div>
            <label className="label" htmlFor="url">Link do wpisu na X</label>
            <div className="flex gap-2">
              <input id="url" name="url" className="input" placeholder="https://x.com/autor/status/…" autoComplete="off"
                autoFocus={!thought} value={url} onChange={(e) => setUrl(e.target.value)}
                onKeyDown={(e) => {
                  // Enter reads the post instead of saving a half-empty form.
                  if (e.key === "Enter") {
                    e.preventDefault();
                    if (url.trim() && !loading) load(url);
                  }
                }}
                onPaste={(e) => {
                  const pasted = e.clipboardData.getData("text");
                  if (!text && !loading && parseXUrl(pasted)) {
                    e.preventDefault();
                    setUrl(pasted.trim());
                    load(pasted);
                  }
                }} />
              <button type="button" className="btn-secondary shrink-0" disabled={loading || !url.trim()} onClick={() => load(url)}>
                {loading ? "Pobieranie…" : "Pobierz treść"}
              </button>
            </div>
            {err("url")}
            {loadError && (
              <p role="alert" className="mt-1 text-sm text-rose-600">
                {loadError.error}{" "}
                {loadError.existingId && <Link className="underline" href={`/thoughts/${loadError.existingId}/edit`}>Otwórz zapisany wpis</Link>}
              </p>
            )}
            {hint && <p role="status" className="mt-1 text-sm text-amber-700">{hint}</p>}
          </div>
          <div>
            <label className="label" htmlFor="text">Treść</label>
            <textarea id="text" name="text" rows={6} className="input" value={text} onChange={(e) => setText(e.target.value)} />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="label" htmlFor="author">Autor</label>
              <input id="author" name="author" className="input" value={author} onChange={(e) => setAuthor(e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="handle">Konto</label>
              <input id="handle" name="handle" className="input" placeholder="@autor" value={handle} onChange={(e) => setHandle(e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="postedOn">Data wpisu</label>
              <input id="postedOn" name="postedOn" type="date" className="input" value={postedOn} onChange={(e) => setPostedOn(e.target.value)} />
              {err("postedOn")}
            </div>
          </div>
        </section>

        <section className="card space-y-4 p-4">
          <div>
            <label className="label" htmlFor="comment">Dlaczego to ważne</label>
            <textarea id="comment" name="comment" rows={3} className="input" placeholder="Twój komentarz, np. kiedy o tym zapominasz"
              value={comment} onChange={(e) => setComment(e.target.value)} />
          </div>
          <button type="button" aria-pressed={starred} onClick={() => setStarred(!starred)} className="flex items-center gap-2 text-sm">
            <span className={`text-2xl leading-none ${starred ? "text-amber-500" : "text-slate-300"}`}>★</span>
            Najważniejsza: pokazuj na początku przeglądu
          </button>
          <div>
            <span className="label">Tagi</span>
            <TagChoice tags={tags} selected={tagIds} onChange={setTagIds} />
          </div>
        </section>

        <section className="card space-y-3 p-4">
          <h2 className="font-medium">Zrzuty ekranu</h2>
          <ImageField field={images} existing={(thought?.imageIds ?? []).map((id) => ({ id }))} />
        </section>

        <div className="flex items-center gap-3">
          <button className="btn-primary" disabled={pending || loading}>
            {pending ? "Zapisywanie…" : thought ? "Zapisz zmiany" : "Zapisz myśl"}
          </button>
          <Link href="/thoughts" className="btn-secondary">Anuluj</Link>
          {state?.error && <p role="alert" className="text-sm text-rose-600">{state.error}</p>}
        </div>
      </form>

      {thought && (
        <form action={deleteThought} onSubmit={(e) => { if (!confirm("Usunąć tę myśl razem ze zrzutami?")) e.preventDefault(); }}>
          <input type="hidden" name="id" value={thought.id} />
          <button className="btn-danger border border-rose-200 px-3 py-2">Usuń myśl</button>
        </form>
      )}
    </div>
  );
}

/** Toggleable tags plus a field that creates a new one without leaving the form. */
function TagChoice({ tags, selected, onChange }: {
  tags: ThoughtTag[];
  selected: number[];
  onChange: (ids: number[]) => void;
}) {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [adding, startAdding] = useTransition();
  const add = () => {
    if (!name.trim() || adding) return;
    const known = tags.find((t) => t.name.toLowerCase() === name.trim().toLowerCase());
    if (known) {
      if (!selected.includes(known.id)) onChange([...selected, known.id]);
      return setName("");
    }
    startAdding(async () => {
      const fd = new FormData();
      fd.set("name", name);
      fd.set("color", TAG_PALETTE[tags.length % TAG_PALETTE.length]);
      const res = await saveThoughtTag(null, fd);
      if (!res?.id) return setError(res?.error ?? "Nie udało się dodać tagu.");
      setError(null);
      setName("");
      onChange([...selected, res.id]);
    });
  };
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {tags.map((t) => {
        const on = selected.includes(t.id);
        return (
          <button key={t.id} type="button" aria-pressed={on}
            onClick={() => onChange(on ? selected.filter((x) => x !== t.id) : [...selected, t.id])}
            className="rounded-full border px-2.5 py-1 text-xs font-medium"
            style={on
              ? { backgroundColor: t.color, borderColor: t.color, color: "white" }
              : { borderColor: `${t.color}66`, color: t.color }}>
            {t.name}
          </button>
        );
      })}
      <input className="input w-44 py-1" placeholder="Nowy tag, np. ryzyko" aria-label="Nowy tag" value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} />
      <button type="button" className="btn-ghost" disabled={adding || !name.trim()} onClick={add}>Dodaj tag</button>
      {error && <p role="alert" className="basis-full text-sm text-rose-600">{error}</p>}
    </div>
  );
}
