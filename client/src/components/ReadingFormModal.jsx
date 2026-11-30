import { useState, useEffect, useRef } from 'react';
import { createReading, updateReading } from '../services/api';
import { getTodayInAppTimezone } from '../utils/date';
import { READING_SLOTS, validateReadingForm } from '../utils/readings';
import { extractApiErrorMessage } from '../utils/validation';

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * ReadingFormModal — reusable dialog for logging a new reading or editing
 * an existing one, validating against the backend calendar-date, slot, and
 * integer glucose rules before submitting.
 */
export default function ReadingFormModal({
  open,
  initialReading = null,
  defaultDate,
  defaultSlot = 'MORNING',
  onSuccess,
  onClose,
}) {
  const isEditing = Boolean(initialReading);
  const todayStr = getTodayInAppTimezone();

  const [date, setDate] = useState(defaultDate || todayStr);
  const [slot, setSlot] = useState(defaultSlot);
  const [glucoseLevel, setGlucoseLevel] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const dialogRef = useRef(null);
  const glucoseInputRef = useRef(null);
  const previousFocusRef = useRef(null);

  useEffect(() => {
    if (!open) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const currentToday = getTodayInAppTimezone();
    if (initialReading) {
      setDate(initialReading.date);
      setSlot(initialReading.slot);
      setGlucoseLevel(String(initialReading.glucoseLevel));
    } else {
      setDate(defaultDate || currentToday);
      setSlot(defaultSlot || 'MORNING');
      setGlucoseLevel('');
    }
    setFieldErrors({});
    setApiError('');
    setSubmitting(false);

    const frameId = window.requestAnimationFrame(() => {
      glucoseInputRef.current?.focus({ preventScroll: true });
    });

    return () => {
      window.cancelAnimationFrame(frameId);
      const prev = previousFocusRef.current;
      if (prev && prev.isConnected && typeof prev.focus === 'function') {
        prev.focus({ preventScroll: true });
      }
    };
  }, [open, initialReading, defaultDate, defaultSlot]);

  useEffect(() => {
    if (!open) return undefined;

    function handleKeyDown(e) {
      if (e.key === 'Escape' && !submitting) {
        onClose();
        return;
      }

      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll(FOCUSABLE_SELECTOR),
        );
        if (focusables.length === 0) return;

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, submitting, onClose]);

  if (!open) return null;

  function clearFieldError(field) {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: '' }));
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (submitting) return;

    setApiError('');
    const trimmedDate = date.trim();
    const errors = validateReadingForm({
      date: trimmedDate,
      slot,
      glucoseLevel,
    });
    setFieldErrors(errors);

    if (Object.keys(errors).length > 0) {
      return;
    }

    const parsedGlucose = Number(String(glucoseLevel).trim());

    setSubmitting(true);
    try {
      let savedReading;
      if (isEditing) {
        savedReading = await updateReading(initialReading.id, {
          date: trimmedDate,
          slot,
          glucoseLevel: parsedGlucose,
        });
      } else {
        savedReading = await createReading({
          date: trimmedDate,
          slot,
          glucoseLevel: parsedGlucose,
        });
      }
      onSuccess(savedReading, isEditing ? 'updated' : 'created');
    } catch (err) {
      const status = err?.response?.status;
      if (status === 409) {
        setApiError(
          extractApiErrorMessage(
            err,
            'A reading already exists for this date and slot.',
          ),
        );
      } else {
        setApiError(
          extractApiErrorMessage(
            err,
            isEditing
              ? 'Unable to update reading. Please try again.'
              : 'Unable to save reading. Please try again.',
          ),
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-ink/35 px-4 py-6 backdrop-blur-[2px]"
      onClick={() => {
        if (!submitting) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="reading-form-title"
        className="w-full max-w-md rounded-2xl border border-border-subtle bg-warm-white p-6 shadow-md sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2
              id="reading-form-title"
              className="font-heading text-lg font-semibold text-ink"
            >
              {isEditing ? 'Edit glucose reading' : 'Log glucose reading'}
            </h2>
            <p className="mt-1 text-xs text-ink-muted">
              Enter a reading between 40 and 600 mg/dL.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-ink-muted hover:bg-soft-neutral hover:text-ink focus:outline-none focus:ring-2 focus:ring-forest/25 disabled:opacity-50"
          >
            <svg
              className="h-4 w-4"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              aria-hidden="true"
            >
              <path strokeLinecap="round" d="M5 5l10 10M15 5L5 15" />
            </svg>
          </button>
        </div>

        {apiError && (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-error-border bg-error-bg px-3.5 py-2.5 text-sm text-error"
          >
            {apiError}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {/* Date */}
          <div>
            <label
              htmlFor="reading-date"
              className="mb-1.5 block text-sm font-medium text-ink"
            >
              Date
            </label>
            <input
              id="reading-date"
              name="date"
              type="date"
              max={todayStr}
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                clearFieldError('date');
              }}
              disabled={submitting}
              aria-invalid={Boolean(fieldErrors.date)}
              aria-describedby={fieldErrors.date ? 'reading-date-error' : undefined}
              className={`w-full rounded-lg border bg-warm-white px-3.5 py-2.5 text-sm tabular-nums text-ink transition-colors focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:bg-soft-neutral ${
                fieldErrors.date
                  ? 'border-error focus:border-error focus:ring-error/20'
                  : 'border-border-subtle hover:border-muted-green/60 focus:border-forest focus:ring-forest/15'
              }`}
            />
            {fieldErrors.date && (
              <p id="reading-date-error" className="mt-1.5 text-xs text-error">
                {fieldErrors.date}
              </p>
            )}
          </div>

          {/* Reading Slot */}
          <div>
            <label
              htmlFor="reading-slot"
              className="mb-1.5 block text-sm font-medium text-ink"
            >
              Reading slot
            </label>
            <select
              id="reading-slot"
              name="slot"
              value={slot}
              onChange={(e) => {
                setSlot(e.target.value);
                clearFieldError('slot');
              }}
              disabled={submitting}
              aria-invalid={Boolean(fieldErrors.slot)}
              aria-describedby={fieldErrors.slot ? 'reading-slot-error' : undefined}
              className={`w-full rounded-lg border bg-warm-white px-3.5 py-2.5 text-sm text-ink transition-colors focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:bg-soft-neutral ${
                fieldErrors.slot
                  ? 'border-error focus:border-error focus:ring-error/20'
                  : 'border-border-subtle hover:border-muted-green/60 focus:border-forest focus:ring-forest/15'
              }`}
            >
              {READING_SLOTS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
            {fieldErrors.slot && (
              <p id="reading-slot-error" className="mt-1.5 text-xs text-error">
                {fieldErrors.slot}
              </p>
            )}
          </div>

          {/* Glucose Level */}
          <div>
            <label
              htmlFor="reading-glucose"
              className="mb-1.5 block text-sm font-medium text-ink"
            >
              Glucose level (mg/dL)
            </label>
            <input
              ref={glucoseInputRef}
              id="reading-glucose"
              name="glucoseLevel"
              type="text"
              inputMode="numeric"
              placeholder="e.g. 112"
              value={glucoseLevel}
              onChange={(e) => {
                setGlucoseLevel(e.target.value);
                clearFieldError('glucoseLevel');
              }}
              disabled={submitting}
              aria-invalid={Boolean(fieldErrors.glucoseLevel)}
              aria-describedby={
                fieldErrors.glucoseLevel
                  ? 'reading-glucose-error reading-glucose-hint'
                  : 'reading-glucose-hint'
              }
              className={`w-full rounded-lg border bg-warm-white px-3.5 py-2.5 text-sm tabular-nums text-ink placeholder:text-ink-muted/60 transition-colors focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:bg-soft-neutral ${
                fieldErrors.glucoseLevel
                  ? 'border-error focus:border-error focus:ring-error/20'
                  : 'border-border-subtle hover:border-muted-green/60 focus:border-forest focus:ring-forest/15'
              }`}
            />
            <p id="reading-glucose-hint" className="mt-1.5 text-xs text-ink-muted">
              Whole number between 40 and 600 mg/dL.
            </p>
            {fieldErrors.glucoseLevel && (
              <p id="reading-glucose-error" className="mt-1 text-xs font-medium text-error">
                {fieldErrors.glucoseLevel}
              </p>
            )}
          </div>

          <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="min-h-[44px] rounded-lg border border-border-subtle bg-warm-white px-4 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-soft-neutral focus:outline-none focus:ring-2 focus:ring-forest/25 disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-0"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-forest px-5 py-2.5 text-sm font-semibold text-warm-white transition-colors hover:bg-forest-hover focus:outline-none focus:ring-2 focus:ring-forest/40 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-0"
            >
              {submitting && (
                <span
                  className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-warm-white/35 border-t-warm-white"
                  aria-hidden="true"
                />
              )}
              {submitting
                ? 'Saving…'
                : isEditing
                  ? 'Save changes'
                  : 'Save reading'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
