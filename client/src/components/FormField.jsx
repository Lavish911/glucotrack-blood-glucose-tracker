/**
 * FormField — accessible reusable input field supporting text, email,
 * and password inputs with an optional show/hide visibility toggle.
 */
export default function FormField({
  id,
  label,
  type = 'text',
  value,
  onChange,
  placeholder,
  autoComplete,
  error,
  showToggle = false,
  isRevealed = false,
  onToggleReveal,
  disabled = false,
}) {
  const inputType = showToggle ? (isRevealed ? 'text' : 'password') : type;
  const errorId = `${id}-error`;

  return (
    <div>
      <label
        htmlFor={id}
        className="mb-1.5 block text-sm font-medium text-ink"
      >
        {label}
      </label>

      <div className="relative">
        <input
          id={id}
          name={id}
          type={inputType}
          autoComplete={autoComplete}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          className={`w-full rounded-lg border bg-warm-white px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/60 transition-colors focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:bg-soft-neutral ${
            showToggle ? 'pr-16' : ''
          } ${
            error
              ? 'border-error focus:border-error focus:ring-error/20'
              : 'border-border-subtle hover:border-muted-green/60 focus:border-forest focus:ring-forest/15'
          }`}
        />

        {showToggle && (
          <button
            type="button"
            onClick={onToggleReveal}
            disabled={disabled}
            aria-label={isRevealed ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
            aria-pressed={isRevealed}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded px-2 py-1 text-xs font-medium text-muted-green transition-colors hover:bg-soft-neutral hover:text-forest focus:outline-none focus:ring-2 focus:ring-forest/20 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isRevealed ? 'Hide' : 'Show'}
          </button>
        )}
      </div>

      {error && (
        <p id={errorId} className="mt-1.5 text-xs text-error">
          {error}
        </p>
      )}
    </div>
  );
}
