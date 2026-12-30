import type { Metadata } from "next";
import { Suspense } from "react";
import { ThoughtForm } from "@/components/thought-form";
import { listThoughtTags } from "@/lib/data";

export const metadata: Metadata = { title: "Nowa myśl" };

export default function NewThoughtPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Nowa myśl</h1>
      <Suspense fallback={<p className="text-slate-500">Wczytywanie…</p>}>
        <NewThought />
      </Suspense>
    </div>
  );
}

async function NewThought() {
  return <ThoughtForm tags={await listThoughtTags()} />;
}
