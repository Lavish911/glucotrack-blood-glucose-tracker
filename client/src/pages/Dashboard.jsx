import { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import {
  getDailyReport,
  getMonthToDateReport,
  getPreviousMonthReport,
  isRequestCanceled,
} from '../services/api';
import {
  formatDisplayDate,
  getTodayInAppTimezone,
  isFutureCalendarDate,
  isValidCalendarDate,
} from '../utils/date';
import { pickDefaultSlot, sortReadingsChronologically } from '../utils/readings';
import { extractApiErrorMessage } from '../utils/validation';
import { useReadingActions } from '../hooks/useReadingActions';
import DashboardOverview from '../components/DashboardOverview';
import DailyProgressBar from '../components/DailyProgressBar';
import ReadingList from '../components/ReadingList';
import MonthlySummary from '../components/MonthlySummary';
import MonthlyGlucoseTrendChart from '../components/MonthlyGlucoseTrendChart';
import ReadingFormModal from '../components/ReadingFormModal';
import ConfirmDialog from '../components/ConfirmDialog';
import LoadingState from '../components/LoadingState';
import ErrorBanner from '../components/ErrorBanner';
import SuccessBanner from '../components/SuccessBanner';

export default function Dashboard() {
  const { user } = useAuth();
  const todayStr = getTodayInAppTimezone();

  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [dailyReport, setDailyReport] = useState(null);
  const [monthToDateReport, setMonthToDateReport] = useState(null);
  const [previousMonthReport, setPreviousMonthReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const fetchVersionRef = useRef(0);
  const hasLoadedRef = useRef(false);

  const loadReports = useCallback(
    async ({ signal, background } = {}) => {
      if (!isValidCalendarDate(selectedDate)) {
        setError('Please select a valid date in YYYY-MM-DD format.');
        setLoading(false);
        setRefreshing(false);
        return;
      }

      if (isFutureCalendarDate(selectedDate)) {
        setError('Report date cannot be in the future.');
        setLoading(false);
        setRefreshing(false);
        return;
      }

      const useBackground = background ?? hasLoadedRef.current;
      const version = fetchVersionRef.current + 1;
      fetchVersionRef.current = version;

      if (useBackground) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError('');

      try {
        const filters = { date: selectedDate };
        const [daily, monthToDate, previousMonth] = await Promise.all([
          getDailyReport(filters, { signal }),
          getMonthToDateReport(filters, { signal }),
          getPreviousMonthReport(filters, { signal }),
        ]);

        if (fetchVersionRef.current !== version) return;

        hasLoadedRef.current = true;
        setDailyReport(daily);
        setMonthToDateReport(monthToDate);
        setPreviousMonthReport(previousMonth);
      } catch (err) {
        if (isRequestCanceled(err) || fetchVersionRef.current !== version) {
          return;
        }
        setError(
          extractApiErrorMessage(
            err,
            'Unable to load your dashboard reports right now. Please try again.',
          ),
        );
      } finally {
        if (fetchVersionRef.current === version) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [selectedDate],
  );

  useEffect(() => {
    const controller = new AbortController();
    loadReports({ signal: controller.signal });
    return () => controller.abort();
  }, [loadReports]);

  const refreshAfterMutation = useCallback(
    () => loadReports({ background: true }),
    [loadReports],
  );

  const isSelectedDateToday = selectedDate === todayStr;
  const displayedDate = dailyReport?.period?.startDate || selectedDate;
  const displayedIsToday = displayedDate === todayStr;
  const selectedDayReadings = sortReadingsChronologically(dailyReport?.readings || []);
  const nextSuggestedSlot = pickDefaultSlot(selectedDayReadings);

  const {
    formProps,
    confirmDialogProps,
    successMessage,
    clearSuccessMessage,
    openCreateModal,
    openEditModal,
    openDeleteConfirm,
  } = useReadingActions({
    onAfterMutation: refreshAfterMutation,
    // Always keep the new-reading form defaulting to today's date in APP_TIMEZONE.
    defaultDate: todayStr,
  });

  const hasLoadedReports =
    Boolean(dailyReport) && Boolean(monthToDateReport) && Boolean(previousMonthReport);
  const isStaleDisplayedReport =
    refreshing &&
    hasLoadedReports &&
    isValidCalendarDate(selectedDate) &&
    dailyReport?.period?.startDate !== selectedDate;

  return (
    <div className="space-y-8">
      {/* Header Row */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-sm font-medium text-muted-green">
            Welcome{user?.name ? `, ${user.name}` : ''}
          </p>
          <h1 className="mt-0.5 font-heading text-2xl font-bold tracking-tight text-forest sm:text-3xl">
            Glucose dashboard
          </h1>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border-subtle bg-soft-neutral/60 px-3 py-1.5">
            <label
              htmlFor="dashboard-report-date"
              className="text-xs font-medium text-ink-muted"
            >
              Report date
            </label>
            <input
              id="dashboard-report-date"
              type="date"
              max={todayStr}
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="rounded-md border border-border-subtle bg-warm-white px-2.5 py-1 text-sm tabular-nums text-ink transition-colors hover:border-muted-green/60 focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/15"
            />
            {!isSelectedDateToday && (
              <button
                type="button"
                onClick={() => setSelectedDate(todayStr)}
                className="inline-flex min-h-[32px] items-center rounded-md border border-forest/25 bg-warm-white px-2.5 py-1 text-xs font-semibold text-forest transition-colors hover:border-forest/45 hover:bg-sand-subtle focus:outline-none focus:ring-2 focus:ring-forest/25"
              >
                Today
              </button>
            )}
            {refreshing && (
              <span
                role="status"
                aria-live="polite"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-green"
              >
                <span
                  className="h-3 w-3 animate-spin rounded-full border-2 border-sand border-t-forest"
                  aria-hidden="true"
                />
                Updating…
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => openCreateModal(displayedIsToday ? nextSuggestedSlot : 'MORNING')}
            className="inline-flex w-full items-center justify-center rounded-lg bg-forest px-4 py-2.5 text-sm font-semibold text-warm-white transition-colors hover:bg-forest-hover focus:outline-none focus:ring-2 focus:ring-forest/40 focus:ring-offset-2 sm:w-auto"
          >
            + Log reading
          </button>
        </div>
      </div>

      <SuccessBanner
        message={successMessage}
        onDismiss={clearSuccessMessage}
      />

      {error && (
        <ErrorBanner
          message={error}
          onRetry={() => loadReports({ background: hasLoadedReports })}
          retryDisabled={loading || refreshing}
        />
      )}

      {loading && !hasLoadedReports ? (
        <LoadingState message="Loading your daily and monthly reports…" />
      ) : hasLoadedReports ? (
        <div
          aria-busy={refreshing}
          className="space-y-8"
        >
          {isStaleDisplayedReport && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-center gap-2.5 rounded-xl border border-sand bg-sand-subtle/75 px-4 py-2.5 text-xs font-medium text-forest"
            >
              <span
                className="h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-sand border-t-forest"
                aria-hidden="true"
              />
              <span>
                Loading reports for {formatDisplayDate(selectedDate)}…
              </span>
            </div>
          )}

          <div
            className={`space-y-8 transition-opacity duration-150 ${
              isStaleDisplayedReport ? 'pointer-events-none opacity-55' : 'opacity-100'
            }`}
          >
            <DashboardOverview report={dailyReport} isToday={displayedIsToday} />

            <DailyProgressBar
              readings={selectedDayReadings}
              isToday={displayedIsToday}
              onSelectMissingSlot={(slot) => openCreateModal(slot)}
            />

            {/* Selected Date Readings */}
            <section aria-labelledby="todays-readings-heading" className="space-y-4">
              <div className="flex items-center justify-between gap-4">
                <h2
                  id="todays-readings-heading"
                  className="font-heading text-lg font-semibold text-ink"
                >
                  {displayedIsToday
                    ? "Today's readings"
                    : `Readings for ${formatDisplayDate(displayedDate)}`}
                </h2>
                <Link
                  to="/readings"
                  className="text-sm font-semibold text-forest hover:underline"
                >
                  All readings &rarr;
                </Link>
              </div>

              <ReadingList
                readings={selectedDayReadings}
                emptyTitle={
                  displayedIsToday ? 'No readings logged today' : 'No readings logged for this date'
                }
                emptyDescription={
                  displayedIsToday
                    ? 'Record your morning or post-meal reading to track today’s summary.'
                    : 'No blood glucose readings were recorded on the selected date.'
                }
                emptyActionLabel={displayedIsToday ? 'Log today’s first reading' : 'Log reading'}
                onEmptyAction={() =>
                  openCreateModal(displayedIsToday ? nextSuggestedSlot : 'MORNING')
                }
                onEdit={openEditModal}
                onDelete={openDeleteConfirm}
              />
            </section>

            <MonthlySummary
              monthToDateReport={monthToDateReport}
              previousMonthReport={previousMonthReport}
            />

            <MonthlyGlucoseTrendChart report={monthToDateReport} />
          </div>
        </div>
      ) : null}

      <ReadingFormModal {...formProps} />

      <ConfirmDialog {...confirmDialogProps} />
    </div>
  );
}
