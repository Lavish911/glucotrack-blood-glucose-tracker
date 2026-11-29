/**
 * SuccessBanner — calm confirmation alert shown after mutations.
 */
export default function SuccessBanner({ message, onDismiss }) {
  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center justify-between gap-3 rounded-xl border border-success-border bg-success-bg px-4 py-3 text-sm text-success"
    >
      <p>{message}</p>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss message"
          className="shrink-0 rounded-lg px-2 py-1 text-xs font-medium text-success/80 hover:text-success focus:outline-none focus:ring-2 focus:ring-success/30"
        >
          Dismiss
        </button>
      )}
    </div>
  );
}
