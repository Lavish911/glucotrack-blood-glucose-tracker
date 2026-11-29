import { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import {
  getDailyReport,
  getMonthToDateReport,
  getPreviousMonthReport,
  isRequestCanceled,
} from '../services/api';
import { getTodayInAppTimezone } from '../utils/date';
import { pickDefaultSlot, sortReadingsChronologically } from '../utils/readings';
import { extractApiErrorMessage } from '../utils/validation';
import { useReadingActions } from '../hooks/useReadingActions';
import DashboardOverview from '../components/DashboardOverview';
import DailyProgressBar from '../components/DailyProgressBar';
import ReadingList from '../components/ReadingList';
import MonthlySummary from '../components/MonthlySummary';
import ReadingFormModal from '../components/ReadingFormModal';
import ConfirmDialog from '../components/ConfirmDialog';
import LoadingState from '../components/LoadingState';
import ErrorBanner from '../components/ErrorBanner';
import SuccessBanner from '../components/SuccessBanner';

export default function Dashboard() {
  const { user } = useAuth();

  const [dailyReport, setDailyReport] = useState(null);
  const [monthToDateReport, setMonthToDateReport] = useState(null);
  const [previousMonthReport, setPreviousMonthReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const fetchVersionRef = useRef(0);

  const loadReports = useCallback(async ({ signal, background = false } = {}) => {
    const version = fetchVersionRef.current + 1;
    fetchVersionRef.current = version;

    if (background) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError('');

    try {
      const [daily, monthToDate, previousMonth] = await Promise.all([
        getDailyReport({}, { signal }),
        getMonthToDateReport({ signal }),
        getPreviousMonthReport({ signal }),
      ]);

      if (fetchVersionRef.current !== version) return;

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
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadReports({ signal: controller.signal, background: false });
    return () => controller.abort();
  }, [loadReports]);

  const refreshAfterMutation = useCallback(
    () => loadReports({ background: true }),
    [loadReports],
  );

  const todayStr = dailyReport?.period?.startDate || getTodayInAppTimezone();
  const todaysReadings = sortReadingsChronologically(dailyReport?.readings || []);
  const nextSuggestedSlot = pickDefaultSlot(todaysReadings);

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
    defaultDate: todayStr,
  });

  const hasLoadedReports =
    Boolean(dailyReport) && Boolean(monthToDateReport) && Boolean(previousMonthReport);

  return (
    <div className="space-y-8">
      {/* Header Row */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-muted-green">
            Welcome{user?.name ? `, ${user.name}` : ''}
          </p>
          <h1 className="mt-0.5 font-heading text-2xl font-bold tracking-tight text-forest sm:text-3xl">
            Glucose dashboard
          </h1>
        </div>

        <button
          type="button"
          onClick={() => openCreateModal(nextSuggestedSlot)}
          className="inline-flex w-full items-center justify-center rounded-lg bg-forest px-4 py-2.5 text-sm font-semibold text-warm-white transition-colors hover:bg-forest-hover focus:outline-none focus:ring-2 focus:ring-forest/40 focus:ring-offset-2 sm:w-auto"
        >
          + Log reading
        </button>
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
        <>
          <DashboardOverview report={dailyReport} />

          <DailyProgressBar
            readings={todaysReadings}
            onSelectMissingSlot={(slot) => openCreateModal(slot)}
          />

          {/* Today's Readings */}
          <section aria-labelledby="todays-readings-heading" className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <h2
                id="todays-readings-heading"
                className="font-heading text-lg font-semibold text-ink"
              >
                Today&apos;s readings
              </h2>
              <Link
                to="/readings"
                className="text-sm font-semibold text-forest hover:underline"
              >
                All readings &rarr;
              </Link>
            </div>

            <ReadingList
              readings={todaysReadings}
              emptyTitle="No readings logged today"
              emptyDescription="Record your morning or post-meal reading to track today’s summary."
              emptyActionLabel="Log today’s first reading"
              onEmptyAction={() => openCreateModal(nextSuggestedSlot)}
              onEdit={openEditModal}
              onDelete={openDeleteConfirm}
            />
          </section>

          <MonthlySummary
            monthToDateReport={monthToDateReport}
            previousMonthReport={previousMonthReport}
          />
        </>
      ) : null}

      <ReadingFormModal {...formProps} />

      <ConfirmDialog {...confirmDialogProps} />
    </div>
  );
}
