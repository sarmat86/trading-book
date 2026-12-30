"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { markReviewed, startReview } from "@/app/actions";
import type { Thought } from "@/lib/thoughts";
import { ThoughtBody } from "./thought-body";

/**
 * Opens a short review of saved thoughts over the current page, one at a
 * time. It is a dialog so that a trade form being filled in stays as it is.
 */
export function ReviewButton({ className = "btn-secondary" }: { className?: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [list, setList] = useState<Thought[] | null>(null);
  const [index, setIndex] = useState(0);
  const [failed, setFailed] = useState(false);
  const [loading, startLoading] = useTransition();

  const load = () => {
    setFailed(false);
    startLoading(async () => {
      try {
        const next = await startReview();
        setList(next);
        setIndex(0);
        if (next[0]) await markReviewed(next[0].id);
      } catch {
        setFailed(true);
      }
    });
  };
  const open = () => {
    setList(null);
    dialog.current?.showModal();
    load();
  };
  const go = (to: number) => {
    if (!list || to < 0 || to > list.length) return;
    // Only thoughts that were really shown count as read.
    if (to > index && list[to]) markReviewed(list[to].id).catch(() => {});
    setIndex(to);
  };
  // The page can be hidden with the dialog open (a link inside it was used).
  useEffect(() => {
    const el = dialog.current;
    return () => el?.close();
  }, []);

  const thought = list?.[index];
  const close = () => dialog.current?.close();

  return (
    <>
      <button type="button" className={className} onClick={open}>Przegląd przed zagraniem</button>
      <dialog ref={dialog} aria-label="Przegląd przed zagraniem"
        onKeyDown={(e) => {
          // While an image is open full screen, the arrows and Esc belong to it.
          if (e.currentTarget.querySelector('[role="dialog"]')) {
            if (e.key === "Escape") e.preventDefault();
            return;
          }
          if (e.key === "ArrowRight") go(index + 1);
          if (e.key === "ArrowLeft") go(index - 1);
        }}
        className="m-auto w-[min(42rem,calc(100vw-2rem))] rounded-lg p-0 text-left text-slate-900 shadow-xl backdrop:bg-slate-900/50">
        <div className="flex max-h-[85vh] flex-col">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
            <h2 className="font-medium">Przegląd przed zagraniem</h2>
            <span className="text-sm text-slate-500">{thought && !loading ? `${index + 1} z ${list.length}` : ""}</span>
          </div>
          <div className="min-h-48 overflow-y-auto px-5 py-5">
            {failed ? (
              <p role="alert" className="text-rose-600">Nie udało się wczytać myśli.</p>
            ) : loading || !list ? (
              <p className="text-slate-500">Wczytywanie…</p>
            ) : list.length === 0 ? (
              <p className="text-slate-500">
                Nie masz jeszcze żadnych myśli. <Link href="/thoughts/new" className="underline">Dodaj pierwszą</Link>.
              </p>
            ) : thought ? (
              <ThoughtBody key={thought.id} thought={thought} large />
            ) : (
              <p className="py-8 text-center text-lg">To wszystko na teraz. Dobrego zagrania!</p>
            )}
          </div>
          <div className="flex gap-2 border-t border-slate-200 px-5 py-3">
            <button type="button" className="btn-ghost mr-auto" onClick={close}>Zamknij</button>
            {thought && !loading && (
              <>
                <button type="button" className="btn-secondary" disabled={index === 0} onClick={() => go(index - 1)}>Poprzednia</button>
                <button type="button" className="btn-primary" autoFocus onClick={() => go(index + 1)}>
                  {index === list.length - 1 ? "Zakończ" : "Następna"}
                </button>
              </>
            )}
            {list && list.length > 0 && !thought && !loading && (
              <>
                <button type="button" className="btn-secondary" onClick={load}>Pokaż kolejne</button>
                <button type="button" className="btn-primary" autoFocus onClick={close}>Gotowe</button>
              </>
            )}
          </div>
        </div>
      </dialog>
    </>
  );
}
