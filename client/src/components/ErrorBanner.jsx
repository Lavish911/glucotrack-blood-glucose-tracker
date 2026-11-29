/**
 * ErrorBanner — accessible inline alert supporting optional retry or dismiss actions.
 */
export default function ErrorBanner({
  message,
  onRetry,
  onDismiss,
  retryDisabled = false,
}) {
  if (!message) return null;

  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-xl border border-error-border bg-error-bg px-4 py-3.5 text-sm text-error sm:flex-row sm:items-center sm:justify-between"
    >
      <p>{message}</p>

      {(onRetry || onDismiss) && (
        <div className="flex shrink-0 items-center gap-2">
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              disabled={retryDisabled}
              className="rounded-lg border border-error-border bg-warm-white px-3 py-1.5 text-xs font-semibold text-error transition-colors hover:bg-error-bg focus:outline-none focus:ring-2 focus:ring-error/30 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Retry
            </button>
          )}
          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss error"
              className="rounded-lg px-2 py-1 text-xs font-medium text-error/80 hover:text-error focus:outline-none focus:ring-2 focus:ring-error/30"
            >
              Dismiss
            </button>
          )}
        </div>
      )}
    </div>
  );
}
