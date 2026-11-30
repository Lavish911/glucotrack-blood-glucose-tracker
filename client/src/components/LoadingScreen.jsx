/**
 * Full-screen calm loading indicator shown while restoring an existing session.
 */
export default function LoadingScreen() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-screen flex-col items-center justify-center bg-warm-white px-4"
    >
      <div className="h-8 w-8 animate-spin rounded-full border-3 border-sand border-t-forest" />
      <p className="mt-3 text-sm text-ink-muted">Loading GlucoTrack…</p>
    </div>
  );
}
