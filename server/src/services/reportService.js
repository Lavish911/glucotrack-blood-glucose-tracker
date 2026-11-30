const prisma = require('../config/prisma');
const {
  READING_SELECT,
  formatReading,
  getTodayDateString,
  parseCalendarDate,
} = require('./readingService');

const MONTH_NAMES = [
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

function computeGlucoseStats(readings) {
  if (readings.length === 0) {
    return {
      readingCount: 0,
      averageGlucose: null,
      minimumGlucose: null,
      maximumGlucose: null,
    };
  }

  let sum = 0;
  let minimumGlucose = readings[0].glucoseLevel;
  let maximumGlucose = readings[0].glucoseLevel;

  for (const reading of readings) {
    sum += reading.glucoseLevel;
    if (reading.glucoseLevel < minimumGlucose) {
      minimumGlucose = reading.glucoseLevel;
    }
    if (reading.glucoseLevel > maximumGlucose) {
      maximumGlucose = reading.glucoseLevel;
    }
  }

  return {
    readingCount: readings.length,
    averageGlucose: Math.floor((sum * 20 + readings.length) / (2 * readings.length)) / 10,
    minimumGlucose,
    maximumGlucose,
  };
}

function buildReport(period, rawReadings) {
  const readings = rawReadings.map(formatReading);

  const readingsByDate = new Map();
  for (const reading of readings) {
    if (!readingsByDate.has(reading.date)) {
      readingsByDate.set(reading.date, []);
    }
    readingsByDate.get(reading.date).push(reading);
  }

  const dailyBreakdown = Array.from(readingsByDate.entries())
    .sort(([dateA], [dateB]) => dateB.localeCompare(dateA))
    .map(([date, dayReadings]) => ({
      date,
      ...computeGlucoseStats(dayReadings),
    }));

  const overall = computeGlucoseStats(readings);

  return {
    period,
    summary: {
      readingCount: overall.readingCount,
      daysWithReadings: dailyBreakdown.length,
      averageGlucose: overall.averageGlucose,
      minimumGlucose: overall.minimumGlucose,
      maximumGlucose: overall.maximumGlucose,
    },
    readings,
    dailyBreakdown,
  };
}

function resolveReportTargetDate(query = {}) {
  const hasDate = query.date !== undefined;
  const rawDate = hasDate ? query.date : getTodayDateString();
  const targetDate = parseCalendarDate(rawDate, { disallowFuture: hasDate });

  return {
    targetDate,
    targetDateStr: targetDate.toISOString().slice(0, 10),
  };
}

async function fetchUserReadings(userId, dateFilter) {
  return prisma.reading.findMany({
    where: {
      userId,
      date: dateFilter,
    },
    orderBy: [{ date: 'desc' }, { slot: 'asc' }],
    select: READING_SELECT,
  });
}

async function getDailyReport(userId, query = {}) {
  const { targetDate, targetDateStr } = resolveReportTargetDate(query);
  const rawReadings = await fetchUserReadings(userId, targetDate);

  return buildReport(
    {
      startDate: targetDateStr,
      endDate: targetDateStr,
      label: `Daily (${targetDateStr})`,
    },
    rawReadings
  );
}

async function getMonthToDateReport(userId, query = {}) {
  const { targetDateStr } = resolveReportTargetDate(query);
  const [year, month, day] = targetDateStr.split('-').map(Number);

  const startDate = new Date(Date.UTC(year, month - 1, 1));
  const endDate = new Date(Date.UTC(year, month - 1, day));
  const rawReadings = await fetchUserReadings(userId, {
    gte: startDate,
    lte: endDate,
  });

  const startDateStr = startDate.toISOString().slice(0, 10);

  return buildReport(
    {
      startDate: startDateStr,
      endDate: targetDateStr,
      label: `${MONTH_NAMES[month - 1]} ${year} (Month-to-Date)`,
    },
    rawReadings
  );
}

async function getPreviousMonthReport(userId, query = {}) {
  const { targetDateStr } = resolveReportTargetDate(query);
  const [year, month] = targetDateStr.split('-').map(Number);

  const prevYear = month === 1 ? year - 1 : year;
  const prevMonth = month === 1 ? 12 : month - 1;

  const startDate = new Date(Date.UTC(prevYear, prevMonth - 1, 1));
  const endDate = new Date(Date.UTC(prevYear, prevMonth, 0));
  const rawReadings = await fetchUserReadings(userId, {
    gte: startDate,
    lte: endDate,
  });

  return buildReport(
    {
      startDate: startDate.toISOString().slice(0, 10),
      endDate: endDate.toISOString().slice(0, 10),
      label: `${MONTH_NAMES[prevMonth - 1]} ${prevYear}`,
    },
    rawReadings
  );
}

module.exports = {
  getDailyReport,
  getMonthToDateReport,
  getPreviousMonthReport,
  computeGlucoseStats,
  buildReport,
};
