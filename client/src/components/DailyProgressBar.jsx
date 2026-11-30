import { READING_SLOTS } from '../utils/readings';

/**
 * DailyProgressBar — neutral progress tracker for the four daily reading slots.
 * Does not classify missing slots as medically abnormal.
 */
export default function DailyProgressBar({
  readings = [],
  onSelectMissingSlot,
  isToday = true,
}) {
  const bySlot = new Map(readings.map((r) => [r.slot, r]));
  const completedCount = READING_SLOTS.filter((s) => bySlot.has(s.value)).length;
  const progressPercent = Math.round((completedCount / READING_SLOTS.length) * 100);

  return (
    <section
      aria-labelledby="daily-progress-heading"
      className="rounded-2xl border border-border-subtle bg-warm-white p-5 sm:p-6"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2
            id="daily-progress-heading"
            className="font-heading text-base font-semibold text-ink"
          >
            Daily readings progress
          </h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            {completedCount} of {READING_SLOTS.length} daily slots recorded
            {isToday ? ' today' : ''}
          </p>
        </div>

        <span className="inline-flex w-fit items-center rounded-full bg-sand/70 px-3 py-1 text-xs font-semibold text-forest">
          {completedCount} / {READING_SLOTS.length} recorded
        </span>
      </div>

      {/* Progress Track */}
      <div
        className="mt-4 h-2 w-full overflow-hidden rounded-full bg-soft-neutral"
        role="progressbar"
        aria-valuenow={completedCount}
        aria-valuemin={0}
        aria-valuemax={READING_SLOTS.length}
        aria-label="Daily slots recorded"
      >
        <div
          className="h-full rounded-full bg-forest transition-all duration-300"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Four Daily Slot Tiles */}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {READING_SLOTS.map((slotItem) => {
          const entry = bySlot.get(slotItem.value);
          const isRecorded = Boolean(entry);

          if (isRecorded) {
            return (
              <div
                key={slotItem.value}
                className="flex items-center justify-between rounded-xl border border-sand bg-sand-subtle/60 px-4 py-3"
              >
                <div>
                  <p className="text-xs font-semibold text-forest">
                    {slotItem.label}
                  </p>
                  <p className="mt-0.5 font-heading text-base font-bold tabular-nums text-ink">
                    {entry.glucoseLevel}{' '}
                    <span className="text-xs font-medium text-ink-muted">
                      mg/dL
                    </span>
                  </p>
                </div>
                <span className="rounded-full bg-forest px-2.5 py-0.5 text-[11px] font-medium text-warm-white">
                  Logged
                </span>
              </div>
            );
          }

          if (!isToday) {
            return (
              <div
                key={slotItem.value}
                className="flex items-center justify-between rounded-xl border border-border-subtle bg-soft-neutral/50 px-4 py-3 text-left"
              >
                <div>
                  <p className="text-xs font-medium text-ink">{slotItem.label}</p>
                  <p className="mt-0.5 text-xs text-ink-muted">Not recorded</p>
                </div>
              </div>
            );
          }

          return (
            <button
              key={slotItem.value}
              type="button"
              onClick={() => onSelectMissingSlot?.(slotItem.value)}
              className="flex items-center justify-between rounded-xl border border-border-subtle bg-soft-neutral/50 px-4 py-3 text-left transition-colors hover:border-forest/40 hover:bg-soft-neutral focus:outline-none focus:ring-2 focus:ring-forest/25"
            >
              <div>
                <p className="text-xs font-medium text-ink">{slotItem.label}</p>
                <p className="mt-0.5 text-xs text-ink-muted">Not recorded</p>
              </div>
              <span className="text-xs font-semibold text-forest">+ Log</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
