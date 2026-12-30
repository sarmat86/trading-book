import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ThoughtTagForm, ThoughtTagItem } from "@/components/thought-tag-forms";
import { listThoughtTags } from "@/lib/data";

export const metadata: Metadata = { title: "Tagi myśli" };

export default function ThoughtTagsPage() {
  return (
    <div className="max-w-3xl space-y-4">
      <div>
        <Link href="/thoughts" className="text-sm text-slate-500 hover:underline">← Myśli</Link>
        <h1 className="mt-1 text-2xl font-semibold">Tagi myśli</h1>
        <p className="mt-1 text-sm text-slate-500">Tematy Twoich myśli. Są osobne od tagów zagrań.</p>
      </div>
      <section className="card space-y-3 p-4">
        <ThoughtTagForm />
        <Suspense fallback={<p className="text-slate-500">Wczytywanie…</p>}>
          <TagList />
        </Suspense>
      </section>
    </div>
  );
}

async function TagList() {
  const tags = await listThoughtTags();
  if (tags.length === 0) return <p className="text-sm text-slate-400">Brak tagów.</p>;
  return <ul className="divide-y divide-slate-100">{tags.map((t) => <ThoughtTagItem key={t.id} tag={t} />)}</ul>;
}
