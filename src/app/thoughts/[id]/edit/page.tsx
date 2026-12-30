import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ThoughtForm } from "@/components/thought-form";
import { listThoughts, listThoughtTags } from "@/lib/data";

export const metadata: Metadata = { title: "Edycja myśli" };

export default function EditThoughtPage({ params }: PageProps<"/thoughts/[id]/edit">) {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Edycja myśli</h1>
      <Suspense fallback={<p className="text-slate-500">Wczytywanie…</p>}>
        <EditThought params={params} />
      </Suspense>
    </div>
  );
}

async function EditThought({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [thoughts, tags] = await Promise.all([listThoughts(), listThoughtTags()]);
  const thought = thoughts.find((t) => t.id === Number(id));
  if (!thought) notFound();
  return <ThoughtForm tags={tags} thought={thought} />;
}
