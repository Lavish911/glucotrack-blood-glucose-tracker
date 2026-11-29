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

async function getDailyReport(userId, query = {}) {
  const hasDate = query.date !== undefined;
  const targetDateStr = hasDate ? query.date : getTodayDateString();
  const targetDate = parseCalendarDate(targetDateStr, { disallowFuture: hasDate });

  const rawReadings = await prisma.reading.findMany({
    where: {
      userId,
      date: targetDate,
    },
    orderBy: [{ date: 'desc' }, { slot: 'asc' }],
    select: READING_SELECT,
  });

  const formattedDate = targetDate.toISOString().slice(0, 10);

  return buildReport(
    {
      startDate: formattedDate,
      endDate: formattedDate,
      label: `Daily (${formattedDate})`,
    },
    rawReadings
  );
}

async function getMonthToDateReport(userId) {
  const todayStr = getTodayDateString();
  const [year, month, day] = todayStr.split('-').map(Number);

  const startDate = new Date(Date.UTC(year, month - 1, 1));
  const endDate = new Date(Date.UTC(year, month - 1, day));

  const rawReadings = await prisma.reading.findMany({
    where: {
      userId,
      date: {
        gte: startDate,
        lte: endDate,
      },
    },
    orderBy: [{ date: 'desc' }, { slot: 'asc' }],
    select: READING_SELECT,
  });

  const startDateStr = startDate.toISOString().slice(0, 10);

  return buildReport(
    {
      startDate: startDateStr,
      endDate: todayStr,
      label: `${MONTH_NAMES[month - 1]} ${year} (Month-to-Date)`,
    },
    rawReadings
  );
}

async function getPreviousMonthReport(userId) {
  const todayStr = getTodayDateString();
  const [year, month] = todayStr.split('-').map(Number);

  const prevYear = month === 1 ? year - 1 : year;
  const prevMonth = month === 1 ? 12 : month - 1;

  const startDate = new Date(Date.UTC(prevYear, prevMonth - 1, 1));
  const endDate = new Date(Date.UTC(prevYear, prevMonth, 0));

  const rawReadings = await prisma.reading.findMany({
    where: {
      userId,
      date: {
        gte: startDate,
        lte: endDate,
      },
    },
    orderBy: [{ date: 'desc' }, { slot: 'asc' }],
    select: READING_SELECT,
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
