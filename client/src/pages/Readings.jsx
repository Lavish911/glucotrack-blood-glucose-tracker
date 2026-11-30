import { useState, useEffect, useCallback, useRef } from 'react';
import { listReadings, isRequestCanceled } from '../services/api';
import {
  getCurrentMonthInAppTimezone,
  getTodayInAppTimezone,
  isValidCalendarDate,
  isValidMonthString,
} from '../utils/date';
import { extractApiErrorMessage } from '../utils/validation';
import { useReadingActions } from '../hooks/useReadingActions';
import ReadingList from '../components/ReadingList';
import ReadingFormModal from '../components/ReadingFormModal';
import ConfirmDialog from '../components/ConfirmDialog';
import LoadingState from '../components/LoadingState';
import ErrorBanner from '../components/ErrorBanner';
import SuccessBanner from '../components/SuccessBanner';

const FILTER_MODES = [
  { id: 'all', label: 'All' },
  { id: 'date', label: 'By date' },
  { id: 'month', label: 'By month' },
];

export default function Readings() {
  const todayStr = getTodayInAppTimezone();
  const currentMonthStr = getCurrentMonthInAppTimezone();

  const [filterMode, setFilterMode] = useState('all');
  const [dateFilter, setDateFilter] = useState(todayStr);
  const [monthFilter, setMonthFilter] = useState(currentMonthStr);

  const [readings, setReadings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchVersionRef = useRef(0);

  const loadReadings = useCallback(
    async ({ signal } = {}) => {
      const filters = {};
      if (filterMode === 'date') {
        if (!isValidCalendarDate(dateFilter)) {
          setError('Please select a valid date filter (YYYY-MM-DD).');
          setLoading(false);
          return;
        }
        filters.date = dateFilter;
      } else if (filterMode === 'month') {
        if (!isValidMonthString(monthFilter)) {
          setError('Please enter a valid month filter (YYYY-MM).');
          setLoading(false);
          return;
        }
        filters.month = monthFilter;
      }

      const version = fetchVersionRef.current + 1;
      fetchVersionRef.current = version;
      setLoading(true);
      setError('');

      try {
        const items = await listReadings(filters, { signal });
        if (fetchVersionRef.current !== version) return;
        setReadings(items);
      } catch (err) {
        if (isRequestCanceled(err) || fetchVersionRef.current !== version) {
          return;
        }
        setError(
          extractApiErrorMessage(
            err,
            'Unable to load your readings right now. Please try again.',
          ),
        );
      } finally {
        if (fetchVersionRef.current === version) {
          setLoading(false);
        }
      }
    },
    [filterMode, dateFilter, monthFilter],
  );

  useEffect(() => {
    const controller = new AbortController();
    loadReadings({ signal: controller.signal });
    return () => controller.abort();
  }, [loadReadings]);

  const {
    formProps,
    confirmDialogProps,
    successMessage,
    clearSuccessMessage,
    openCreateModal,
    openEditModal,
    openDeleteConfirm,
  } = useReadingActions({
    onAfterMutation: () => loadReadings(),
    defaultDate:
      filterMode === 'date' && isValidCalendarDate(dateFilter) && dateFilter <= todayStr
        ? dateFilter
        : todayStr,
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-tight text-forest sm:text-3xl">
            Readings
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Review, filter, edit, or delete your recorded blood glucose readings.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openCreateModal('MORNING')}
          className="inline-flex w-full items-center justify-center rounded-lg bg-forest px-4 py-2.5 text-sm font-semibold text-warm-white transition-colors hover:bg-forest-hover focus:outline-none focus:ring-2 focus:ring-forest/40 focus:ring-offset-2 sm:w-auto"
        >
          + Log reading
        </button>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-border-subtle bg-soft-neutral/60 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="group"
          aria-label="Filter readings"
          className="inline-flex w-fit rounded-lg border border-border-subtle bg-warm-white p-1"
        >
          {FILTER_MODES.map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => setFilterMode(mode.id)}
              aria-pressed={filterMode === mode.id}
              className={`font-heading min-h-[34px] rounded-md px-3 py-1.5 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-forest/30 ${
                filterMode === mode.id
                  ? 'bg-sand/75 text-forest'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {filterMode === 'date' && (
            <label className="flex items-center gap-2 text-xs font-medium text-ink">
              <span>Date</span>
              <input
                type="date"
                max={todayStr}
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="rounded-lg border border-border-subtle bg-warm-white px-3 py-1.5 text-sm tabular-nums text-ink transition-colors hover:border-muted-green/60 focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/15"
              />
            </label>
          )}

          {filterMode === 'month' && (
            <label className="flex items-center gap-2 text-xs font-medium text-ink">
              <span>Month</span>
              <input
                type="month"
                max={currentMonthStr}
                placeholder="YYYY-MM"
                value={monthFilter}
                onChange={(e) => setMonthFilter(e.target.value)}
                className="rounded-lg border border-border-subtle bg-warm-white px-3 py-1.5 text-sm text-ink transition-colors hover:border-muted-green/60 focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/15"
              />
            </label>
          )}

          {filterMode !== 'all' && (
            <button
              type="button"
              onClick={() => setFilterMode('all')}
              className="inline-flex min-h-[34px] items-center rounded-md border border-forest/20 bg-warm-white px-2.5 py-1 text-xs font-semibold text-forest transition-colors hover:border-forest/40 hover:bg-sand-subtle focus:outline-none focus:ring-2 focus:ring-forest/25"
            >
              Clear filter
            </button>
          )}
        </div>
      </div>

      <SuccessBanner
        message={successMessage}
        onDismiss={clearSuccessMessage}
      />

      {error && (
        <ErrorBanner
          message={error}
          onRetry={() => loadReadings()}
          retryDisabled={loading}
        />
      )}

      {loading ? (
        <LoadingState message="Loading readings…" />
      ) : !error ? (
        <ReadingList
          readings={readings}
          emptyTitle={
            filterMode === 'all'
              ? 'No readings recorded yet'
              : 'No readings match this filter'
          }
          emptyDescription={
            filterMode === 'all'
              ? 'Log your first blood glucose reading to build your history.'
              : 'Try choosing another date or month, or clear the active filter.'
          }
          emptyActionLabel={filterMode === 'all' ? 'Log first reading' : 'Clear filter'}
          onEmptyAction={
            filterMode === 'all'
              ? () => openCreateModal('MORNING')
              : () => setFilterMode('all')
          }
          onEdit={openEditModal}
          onDelete={openDeleteConfirm}
        />
      ) : null}

      <ReadingFormModal {...formProps} />

      <ConfirmDialog {...confirmDialogProps} />
    </div>
  );
}
