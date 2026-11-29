const prisma = require('../config/prisma');
const config = require('../config');
const AppError = require('../utils/AppError');

const VALID_SLOTS = ['MORNING', 'AFTER_BREAKFAST', 'AFTER_LUNCH', 'AFTER_DINNER'];
const ALLOWED_UPDATE_FIELDS = new Set(['glucoseLevel', 'date', 'slot']);
const MIN_GLUCOSE = 40;
const MAX_GLUCOSE = 600;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

const READING_SELECT = {
  id: true,
  userId: true,
  date: true,
  slot: true,
  glucoseLevel: true,
  createdAt: true,
  updatedAt: true,
};

function getTodayDateString(now = new Date(), timeZone = config.appTimezone) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const byType = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${byType.year}-${byType.month}-${byType.day}`;
}

function formatDateOnly(value) {
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }
  if (typeof value === 'string' && DATE_REGEX.test(value.slice(0, 10))) {
    return value.slice(0, 10);
  }
  return String(value);
}

function formatReading(reading) {
  return {
    id: reading.id,
    userId: reading.userId,
    date: formatDateOnly(reading.date),
    slot: reading.slot,
    glucoseLevel: reading.glucoseLevel,
    createdAt: reading.createdAt,
    updatedAt: reading.updatedAt,
  };
}

function parseCalendarDate(rawDate, { disallowFuture = false } = {}) {
  if (typeof rawDate !== 'string' || !DATE_REGEX.test(rawDate)) {
    throw new AppError('Date must be in strict YYYY-MM-DD format.', 400);
  }

  const [year, month, day] = rawDate.split('-').map(Number);
  const utcDate = new Date(Date.UTC(year, month - 1, day));

  if (
    utcDate.getUTCFullYear() !== year ||
    utcDate.getUTCMonth() !== month - 1 ||
    utcDate.getUTCDate() !== day
  ) {
    throw new AppError('Date is not a valid calendar date.', 400);
  }

  if (disallowFuture && rawDate > getTodayDateString()) {
    throw new AppError('Reading date cannot be in the future.', 400);
  }

  return utcDate;
}

function parseMonthRange(rawMonth) {
  if (typeof rawMonth !== 'string' || !MONTH_REGEX.test(rawMonth)) {
    throw new AppError('Month filter must be in strict YYYY-MM format.', 400);
  }

  const [year, month] = rawMonth.split('-').map(Number);
  const startDate = new Date(Date.UTC(year, month - 1, 1));
  const nextMonthStart = new Date(Date.UTC(year, month, 1));

  return { startDate, nextMonthStart };
}

function validateGlucoseLevel(value) {
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    throw new AppError('Glucose level must be an integer.', 400);
  }

  if (value < MIN_GLUCOSE || value > MAX_GLUCOSE) {
    throw new AppError(`Glucose level must be between ${MIN_GLUCOSE} and ${MAX_GLUCOSE} mg/dL.`, 400);
  }

  return value;
}

function validateSlot(value) {
  if (typeof value !== 'string' || !VALID_SLOTS.includes(value)) {
    throw new AppError(
      `Slot must be one of: ${VALID_SLOTS.join(', ')}.`,
      400
    );
  }

  return value;
}

async function createReading(userId, payload) {
  const body = payload && typeof payload === 'object' && !Array.isArray(payload) ? payload : {};

  if (body.date === undefined || body.date === null) {
    throw new AppError('Date is required.', 400);
  }
  if (body.slot === undefined || body.slot === null) {
    throw new AppError('Slot is required.', 400);
  }
  if (body.glucoseLevel === undefined || body.glucoseLevel === null) {
    throw new AppError('Glucose level is required.', 400);
  }

  const date = parseCalendarDate(body.date, { disallowFuture: true });
  const slot = validateSlot(body.slot);
  const glucoseLevel = validateGlucoseLevel(body.glucoseLevel);

  try {
    const reading = await prisma.reading.create({
      data: {
        userId,
        date,
        slot,
        glucoseLevel,
      },
      select: READING_SELECT,
    });

    return formatReading(reading);
  } catch (err) {
    if (err && err.code === 'P2002') {
      throw new AppError('A reading already exists for this date and slot.', 409);
    }
    if (err && err.code === 'P2003') {
      throw new AppError('User account not found.', 404);
    }
    throw err;
  }
}

async function listReadings(userId, query = {}) {
  const hasDate = query.date !== undefined;
  const hasMonth = query.month !== undefined;

  if (hasDate && hasMonth) {
    throw new AppError('Cannot specify both date and month filters.', 400);
  }

  const where = { userId };

  if (hasDate) {
    where.date = parseCalendarDate(query.date, { disallowFuture: false });
  } else if (hasMonth) {
    const { startDate, nextMonthStart } = parseMonthRange(query.month);
    where.date = {
      gte: startDate,
      lt: nextMonthStart,
    };
  }

  const readings = await prisma.reading.findMany({
    where,
    orderBy: [{ date: 'desc' }, { slot: 'asc' }],
    select: READING_SELECT,
  });

  return readings.map(formatReading);
}

async function getReadingById(userId, readingId) {
  try {
    const reading = await prisma.reading.findUnique({
      where: {
        id: readingId,
        userId,
      },
      select: READING_SELECT,
    });

    if (!reading) {
      throw new AppError('Reading not found.', 404);
    }

    return formatReading(reading);
  } catch (err) {
    if (err && err.code === 'P2023') {
      throw new AppError('Reading not found.', 404);
    }
    throw err;
  }
}

async function updateReading(userId, readingId, payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new AppError('Update payload must be a JSON object.', 400);
  }

  const keys = Object.keys(payload);
  if (keys.length === 0) {
    throw new AppError('At least one field (glucoseLevel, date, slot) must be provided.', 400);
  }

  const disallowedFields = keys.filter((key) => !ALLOWED_UPDATE_FIELDS.has(key));
  if (disallowedFields.length > 0) {
    throw new AppError(`Invalid update field(s): ${disallowedFields.join(', ')}.`, 400);
  }

  const data = {};

  if (Object.prototype.hasOwnProperty.call(payload, 'date')) {
    data.date = parseCalendarDate(payload.date, { disallowFuture: true });
  }
  if (Object.prototype.hasOwnProperty.call(payload, 'slot')) {
    data.slot = validateSlot(payload.slot);
  }
  if (Object.prototype.hasOwnProperty.call(payload, 'glucoseLevel')) {
    data.glucoseLevel = validateGlucoseLevel(payload.glucoseLevel);
  }

  try {
    const updated = await prisma.reading.update({
      where: {
        id: readingId,
        userId,
      },
      data,
      select: READING_SELECT,
    });

    return formatReading(updated);
  } catch (err) {
    if (err && (err.code === 'P2025' || err.code === 'P2023')) {
      throw new AppError('Reading not found.', 404);
    }
    if (err && err.code === 'P2002') {
      throw new AppError('A reading already exists for this date and slot.', 409);
    }
    throw err;
  }
}

async function deleteReading(userId, readingId) {
  try {
    await prisma.reading.delete({
      where: {
        id: readingId,
        userId,
      },
      select: { id: true },
    });
  } catch (err) {
    if (err && (err.code === 'P2025' || err.code === 'P2023')) {
      throw new AppError('Reading not found.', 404);
    }
    throw err;
  }
}

module.exports = {
  VALID_SLOTS,
  READING_SELECT,
  createReading,
  listReadings,
  getReadingById,
  updateReading,
  deleteReading,
  formatReading,
  getTodayDateString,
  parseCalendarDate,
  parseMonthRange,
  formatDateOnly,
};
