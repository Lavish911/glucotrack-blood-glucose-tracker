import { formatDisplayDate } from '../utils/date';
import { formatGlucoseStat } from '../utils/readings';

function PeriodSummaryCard({ title, report }) {
  const summary = report?.summary || {
    readingCount: 0,
    daysWithReadings: 0,
    averageGlucose: null,
    minimumGlucose: null,
    maximumGlucose: null,
  };
  const period = report?.period;
  const isEmpty = summary.readingCount === 0;

  return (
    <div className="rounded-2xl border border-border-subtle bg-warm-white p-5 sm:p-6">
      <div className="flex flex-col gap-1.5 border-b border-border-subtle pb-4">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
          <h3 className="font-heading shrink-0 text-base font-semibold text-ink">
            {title}
          </h3>
          {period?.label && (
            <span className="w-fit rounded-full bg-soft-neutral px-2.5 py-0.5 text-xs font-medium text-ink-muted">
              {period.label}
            </span>
          )}
        </div>
        {period?.startDate && period?.endDate && (
          <p className="text-xs text-ink-muted">
            {formatDisplayDate(period.startDate)} – {formatDisplayDate(period.endDate)}
          </p>
        )}
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
        <div>
          <dt className="text-xs text-ink-muted">Readings</dt>
          <dd className="mt-1 font-heading text-xl font-bold tabular-nums text-ink">
            {summary.readingCount}
          </dd>
        </div>

        <div>
          <dt className="text-xs text-ink-muted">Days logged</dt>
          <dd className="mt-1 font-heading text-xl font-bold tabular-nums text-ink">
            {summary.daysWithReadings}
          </dd>
        </div>

        <div className="col-span-2 sm:col-span-1">
          <dt className="text-xs text-ink-muted">Average</dt>
          <dd className="mt-1 flex items-baseline gap-1 font-heading text-xl font-bold tabular-nums text-forest">
            <span>{formatGlucoseStat(summary.averageGlucose)}</span>
            {summary.averageGlucose !== null && (
              <span className="font-body text-xs font-medium text-ink-muted">
                mg/dL
              </span>
            )}
          </dd>
        </div>

        <div>
          <dt className="text-xs text-ink-muted">Minimum</dt>
          <dd className="mt-1 flex items-baseline gap-1 font-heading text-lg font-semibold tabular-nums text-ink">
            <span>{formatGlucoseStat(summary.minimumGlucose)}</span>
            {summary.minimumGlucose !== null && (
              <span className="font-body text-xs font-normal text-ink-muted">
                mg/dL
              </span>
            )}
          </dd>
        </div>

        <div>
          <dt className="text-xs text-ink-muted">Maximum</dt>
          <dd className="mt-1 flex items-baseline gap-1 font-heading text-lg font-semibold tabular-nums text-ink">
            <span>{formatGlucoseStat(summary.maximumGlucose)}</span>
            {summary.maximumGlucose !== null && (
              <span className="font-body text-xs font-normal text-ink-muted">
                mg/dL
              </span>
            )}
          </dd>
        </div>
      </dl>

      {isEmpty && (
        <p className="mt-4 rounded-lg bg-soft-neutral px-3.5 py-2 text-xs text-ink-muted">
          No readings recorded during this period.
        </p>
      )}
    </div>
  );
}

/**
 * MonthlySummary — renders Month-to-Date and Previous Month reports side by side.
 */
export default function MonthlySummary({ monthToDateReport, previousMonthReport }) {
  return (
    <section aria-labelledby="monthly-summaries-heading" className="space-y-4">
      <h2
        id="monthly-summaries-heading"
        className="font-heading text-lg font-semibold text-ink"
      >
        Monthly summaries
      </h2>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <PeriodSummaryCard title="Month-to-date" report={monthToDateReport} />
        <PeriodSummaryCard title="Previous month" report={previousMonthReport} />
      </div>
    </section>
  );
}
