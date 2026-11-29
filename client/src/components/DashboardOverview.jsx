import StatCard from './StatCard';
import { formatDisplayDate } from '../utils/date';
import { formatGlucoseStat } from '../utils/readings';

/**
 * DashboardOverview — Today's summary stats sourced strictly from GET /api/reports/daily.
 */
export default function DashboardOverview({ report }) {
  const summary = report?.summary || {
    readingCount: 0,
    averageGlucose: null,
    minimumGlucose: null,
    maximumGlucose: null,
  };
  const reportDate = report?.period?.startDate;
  const hasReadings = summary.readingCount > 0;

  return (
    <section aria-labelledby="todays-overview-heading" className="space-y-4">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
        <h2
          id="todays-overview-heading"
          className="font-heading text-lg font-semibold text-ink"
        >
          Today&apos;s overview
        </h2>
        <p className="text-sm text-ink-muted">
          {reportDate ? formatDisplayDate(reportDate) : 'Today'}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Readings today"
          value={summary.readingCount}
          caption={hasReadings ? `${summary.readingCount} of 4 slots` : 'No readings yet'}
          highlight
        />
        <StatCard
          label="Average glucose"
          value={formatGlucoseStat(summary.averageGlucose)}
          unit="mg/dL"
          caption={hasReadings ? 'Mean of today’s readings' : 'No data recorded'}
        />
        <StatCard
          label="Minimum"
          value={formatGlucoseStat(summary.minimumGlucose)}
          unit="mg/dL"
          caption={hasReadings ? 'Lowest reading today' : 'No data recorded'}
        />
        <StatCard
          label="Maximum"
          value={formatGlucoseStat(summary.maximumGlucose)}
          unit="mg/dL"
          caption={hasReadings ? 'Highest reading today' : 'No data recorded'}
        />
      </div>
    </section>
  );
}
