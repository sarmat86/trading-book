import type { Metadata } from "next";
import { Suspense } from "react";
import { GroupForm, GroupHeader, TagForm, TagItem } from "@/components/tag-forms";
import { listTagGroups } from "@/lib/data";

export const metadata: Metadata = { title: "Tagi" };

export default function TagsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Tagi</h1>
        <p className="mt-1 text-sm text-slate-500">
          Grupuj tagi według tego, co opisują: setup, błędy, emocje, sesja. Zarchiwizowany tag zostaje na starych
          zagraniach, ale nie pojawia się przy nowych.
        </p>
      </div>
      <section className="card p-4">
        <GroupForm />
      </section>
      <Suspense fallback={<p className="text-slate-500">Wczytywanie…</p>}>
        <TagGroups />
      </Suspense>
    </div>
  );
}

async function TagGroups() {
  const groups = await listTagGroups({ includeArchived: true });
  const options = groups.some((g) => g.id === null) ? groups : [...groups, { id: null, name: "Bez grupy" }];
  const named = groups.filter((g) => g.id !== null);
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {groups.map((g) => (
        <section key={g.id ?? "none"} className="card space-y-3 p-4">
          <GroupHeader
            group={{ id: g.id, name: g.name, tagCount: g.tags.length }}
            isFirst={g.id === named[0]?.id}
            isLast={g.id === named[named.length - 1]?.id}
          />
          {g.tags.length > 0 ? (
            <ul className="divide-y divide-slate-100">
              {g.tags.map((t) => (
                <TagItem key={t.id} tag={t} groups={options} />
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-400">Brak tagów.</p>
          )}
          <TagForm groupId={g.id} groups={options} />
        </section>
      ))}
    </div>
  );
}
