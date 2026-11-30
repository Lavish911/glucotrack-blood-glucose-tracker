/**
 * StatCard — displays a single numeric/summary metric with restrained border
 * and clean hierarchy, without classifying values medically.
 */
export default function StatCard({
  label,
  value,
  unit,
  caption,
  highlight = false,
}) {
  const hasNumericValue = value !== null && value !== undefined && value !== '—';

  return (
    <div
      className={`rounded-xl border p-4 sm:p-5 ${
        highlight
          ? 'border-sand bg-sand-subtle/75'
          : 'border-border-subtle bg-warm-white'
      }`}
    >
      <p className="text-xs font-medium tracking-wide text-ink-muted uppercase">
        {label}
      </p>
      <div className="mt-2 flex items-baseline gap-1.5">
        <span className="font-heading text-2xl font-bold tabular-nums text-ink sm:text-3xl">
          {value ?? '—'}
        </span>
        {unit && hasNumericValue && (
          <span className="text-xs font-medium text-ink-muted">{unit}</span>
        )}
      </div>
      {caption && <p className="mt-1.5 text-xs text-ink-muted">{caption}</p>}
    </div>
  );
}
