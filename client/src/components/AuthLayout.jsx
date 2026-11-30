/**
 * AuthLayout — shared centered card shell for Login and Register pages.
 */
export default function AuthLayout({
  title,
  subtitle,
  error,
  children,
  footer,
}) {
  return (
    <div className="flex min-h-screen flex-col justify-center bg-soft-neutral px-4 py-10 sm:px-6">
      <div className="mx-auto w-full max-w-md">
        {/* GlucoTrack Brand Header */}
        <div className="mb-8 text-center">
          <div className="mx-auto mb-3 inline-flex items-center gap-2 rounded-full bg-sand/70 px-3.5 py-1 text-xs font-semibold tracking-wide text-forest">
            <span
              className="h-2 w-2 rounded-full bg-forest"
              aria-hidden="true"
            />
            Blood Glucose Tracker
          </div>
          <h1 className="font-heading text-3xl font-bold tracking-tight text-forest">
            GlucoTrack
          </h1>
          <p className="mt-1.5 text-sm text-ink-muted">
            Track your readings. Understand your trends. Stay informed.
          </p>
        </div>

        {/* Auth Card */}
        <div className="rounded-2xl border border-border-subtle bg-warm-white p-6 shadow-xs sm:p-8">
          <div className="mb-6">
            <h2 className="font-heading text-xl font-semibold text-ink">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-1 text-sm text-ink-muted">{subtitle}</p>
            )}
          </div>

          {error && (
            <div
              role="alert"
              className="mb-5 rounded-lg border border-error-border bg-error-bg px-4 py-3 text-sm text-error"
            >
              {error}
            </div>
          )}

          {children}

          {footer && (
            <div className="mt-6 border-t border-border-subtle pt-5 text-center text-sm text-ink-muted">
              {footer}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
