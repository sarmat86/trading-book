import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ReviewButton } from "@/components/review-button";
import { ThoughtList } from "@/components/thought-list";
import { listThoughts, listThoughtTags } from "@/lib/data";

export const metadata: Metadata = { title: "Myśli" };

export default function ThoughtsPage() {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">Myśli</h1>
        <div className="flex flex-wrap gap-2">
          <Link href="/thoughts/tags" className="btn-secondary">Tagi myśli</Link>
          <ReviewButton />
          <Link href="/thoughts/new" className="btn-primary">+ Dodaj myśl</Link>
        </div>
      </div>
      <Suspense fallback={<p className="text-slate-500">Wczytywanie…</p>}>
        <Thoughts />
      </Suspense>
    </div>
  );
}

async function Thoughts() {
  const [thoughts, tags] = await Promise.all([listThoughts(), listThoughtTags()]);
  return <ThoughtList thoughts={thoughts} tags={tags} />;
}
