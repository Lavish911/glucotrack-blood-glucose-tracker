/**
 * EmptyState — neutral prompt shown when no readings exist for a period or filter.
 */
export default function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}) {
  return (
    <div className="rounded-xl border border-dashed border-border-subtle bg-soft-neutral/70 px-6 py-10 text-center">
      <h3 className="font-heading text-base font-semibold text-ink">{title}</h3>
      {description && (
        <p className="mx-auto mt-1.5 max-w-md text-sm text-ink-muted">
          {description}
        </p>
      )}
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 inline-flex items-center rounded-lg bg-forest px-4 py-2 text-sm font-semibold text-warm-white transition-colors hover:bg-forest-hover focus:outline-none focus:ring-2 focus:ring-forest/40 focus:ring-offset-2"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
