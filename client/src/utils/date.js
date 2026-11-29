const DEFAULT_TIMEZONE = 'Asia/Kolkata';
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

const MONTH_SHORT_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const MONTH_FULL_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export function getAppTimezone() {
  const configured = import.meta.env.VITE_APP_TIMEZONE;
  if (typeof configured === 'string' && configured.trim()) {
    try {
      new Intl.DateTimeFormat('en-CA', { timeZone: configured.trim() });
      return configured.trim();
    } catch {
      return DEFAULT_TIMEZONE;
    }
  }
  return DEFAULT_TIMEZONE;
}

/**
 * Returns today's YYYY-MM-DD calendar date in the configured application timezone
 * (never via UTC toISOString truncation).
 */
export function getTodayInAppTimezone(now = new Date(), timeZone = getAppTimezone()) {
  let parts;
  try {
    parts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(now);
  } catch {
    parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: DEFAULT_TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(now);
  }

  const byType = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${byType.year}-${byType.month}-${byType.day}`;
}

export function getCurrentMonthInAppTimezone(now = new Date()) {
  return getTodayInAppTimezone(now).slice(0, 7);
}

/**
 * Validates strict YYYY-MM-DD format and real calendar rollover (e.g. rejects Feb 30).
 */
export function isValidCalendarDate(dateStr) {
  if (typeof dateStr !== 'string' || !DATE_REGEX.test(dateStr)) {
    return false;
  }

  const [year, month, day] = dateStr.split('-').map(Number);
  const utcDate = new Date(Date.UTC(year, month - 1, day));

  return (
    utcDate.getUTCFullYear() === year &&
    utcDate.getUTCMonth() === month - 1 &&
    utcDate.getUTCDate() === day
  );
}

export function isFutureCalendarDate(dateStr) {
  if (!isValidCalendarDate(dateStr)) {
    return false;
  }
  return dateStr > getTodayInAppTimezone();
}

export function isValidMonthString(monthStr) {
  return typeof monthStr === 'string' && MONTH_REGEX.test(monthStr);
}

/**
 * Formats a YYYY-MM-DD calendar date without applying browser-local timezone shifts.
 */
export function formatDisplayDate(dateStr) {
  if (!isValidCalendarDate(dateStr)) {
    return dateStr || '—';
  }
  const [year, month, day] = dateStr.split('-').map(Number);
  return `${day} ${MONTH_SHORT_NAMES[month - 1]} ${year}`;
}

export function formatDisplayMonth(monthStr) {
  if (!isValidMonthString(monthStr)) {
    return monthStr || '—';
  }
  const [year, month] = monthStr.split('-').map(Number);
  return `${MONTH_FULL_NAMES[month - 1]} ${year}`;
}
