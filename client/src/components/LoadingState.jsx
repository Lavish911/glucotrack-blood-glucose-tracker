/**
 * LoadingState — inline loading placeholder for dashboard and reading sections.
 */
export default function LoadingState({ message = 'Loading your glucose data…' }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center justify-center rounded-xl border border-border-subtle bg-soft-neutral/50 px-6 py-12 text-center"
    >
      <div className="h-7 w-7 animate-spin rounded-full border-3 border-sand border-t-forest" />
      <p className="mt-3 text-sm text-ink-muted">{message}</p>
    </div>
  );
}
