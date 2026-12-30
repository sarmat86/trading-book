import { formatDate } from "@/lib/format";
import type { Thought } from "@/lib/thoughts";
import { Gallery } from "./gallery";
import { TagChip } from "./tag-chip";

/** A thought's author line, text, own comment, images and tags. */
export function ThoughtBody({ thought: t, large = false }: { thought: Thought; large?: boolean }) {
  const meta = [t.handle && `@${t.handle}`, t.postedOn && formatDate(t.postedOn)].filter(Boolean).join(" · ");
  return (
    <div className="space-y-3">
      {(t.author || meta || t.url) && (
        <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
          {t.author && <span className="font-medium">{t.author}</span>}
          {meta && <span className="text-slate-500">{meta}</span>}
          {t.url && (
            <a href={t.url} target="_blank" rel="noreferrer" className="text-slate-500 underline hover:text-slate-800">
              Otwórz na X
            </a>
          )}
        </p>
      )}
      {t.text && <p className={`break-words whitespace-pre-wrap ${large ? "text-lg leading-relaxed" : "text-sm"}`}>{t.text}</p>}
      {t.comment && (
        <div className="rounded-md bg-amber-50 px-3 py-2">
          <p className="text-xs font-medium text-amber-800">Dlaczego to ważne</p>
          <p className="text-sm break-words whitespace-pre-wrap">{t.comment}</p>
        </div>
      )}
      {t.imageIds.length > 0 && <Gallery ids={t.imageIds} />}
      {t.tags.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {t.tags.map((tag) => <TagChip key={tag.id} name={tag.name} color={tag.color} />)}
        </div>
      )}
    </div>
  );
}
