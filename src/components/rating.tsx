export function Rating({ value }: { value: number | null }) {
  if (value == null) return <span className="text-slate-400">—</span>;
  return (
    <span className="whitespace-nowrap text-amber-500" aria-label={`Ocena ${value} z 5`} title={`${value}/5`}>
      {"★".repeat(value)}
      <span className="text-slate-300">{"★".repeat(5 - value)}</span>
    </span>
  );
}
