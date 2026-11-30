import ReadingSlotBadge from './ReadingSlotBadge';
import EmptyState from './EmptyState';
import { formatDisplayDate } from '../utils/date';
import { getSlotLabel } from '../utils/readings';

/**
 * ReadingList — responsive list of blood glucose readings showing friendly slot
 * labels, glucose value, calendar date, and Edit / Delete controls.
 */
export default function ReadingList({
  readings = [],
  emptyTitle = 'No readings recorded',
  emptyDescription = 'Log a blood glucose reading to see it listed here.',
  emptyActionLabel,
  onEmptyAction,
  onEdit,
  onDelete,
}) {
  if (readings.length === 0) {
    return (
      <EmptyState
        title={emptyTitle}
        description={emptyDescription}
        actionLabel={emptyActionLabel}
        onAction={onEmptyAction}
      />
    );
  }

  return (
    <div className="divide-y divide-border-subtle overflow-hidden rounded-2xl border border-border-subtle bg-warm-white">
      {readings.map((reading) => {
        const slotLabel = getSlotLabel(reading.slot);
        const displayDate = formatDisplayDate(reading.date);

        return (
          <div
            key={reading.id}
            className="flex flex-col gap-3 px-4 py-4 transition-colors hover:bg-soft-neutral/40 sm:flex-row sm:items-center sm:justify-between sm:px-6"
          >
            <div className="flex flex-wrap items-center gap-3 sm:gap-4">
              <ReadingSlotBadge slot={reading.slot} />

              <div className="flex items-baseline gap-1.5">
                <span className="font-heading text-lg font-bold tabular-nums text-ink">
                  {reading.glucoseLevel}
                </span>
                <span className="text-xs font-medium text-ink-muted">mg/dL</span>
              </div>

              <span className="text-sm text-ink-muted">{displayDate}</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onEdit(reading)}
                aria-label={`Edit ${slotLabel} reading on ${displayDate}`}
                className="inline-flex min-h-[36px] items-center rounded-lg border border-border-subtle bg-warm-white px-3.5 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-soft-neutral hover:text-forest focus:outline-none focus:ring-2 focus:ring-forest/25"
              >
                Edit
              </button>
              <button
                type="button"
                onClick={() => onDelete(reading)}
                aria-label={`Delete ${slotLabel} reading on ${displayDate}`}
                className="inline-flex min-h-[36px] items-center rounded-lg border border-error-border bg-warm-white px-3.5 py-1.5 text-xs font-semibold text-error transition-colors hover:bg-error-bg focus:outline-none focus:ring-2 focus:ring-error/25"
              >
                Delete
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
