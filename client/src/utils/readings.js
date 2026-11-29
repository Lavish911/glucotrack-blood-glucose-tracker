import { isValidCalendarDate, isFutureCalendarDate } from './date';

export const MIN_GLUCOSE = 40;
export const MAX_GLUCOSE = 600;

export const READING_SLOTS = [
  { value: 'MORNING', label: 'Morning' },
  { value: 'AFTER_BREAKFAST', label: 'After Breakfast' },
  { value: 'AFTER_LUNCH', label: 'After Lunch' },
  { value: 'AFTER_DINNER', label: 'After Dinner' },
];

const SLOT_LABEL_MAP = Object.fromEntries(
  READING_SLOTS.map((item) => [item.value, item.label]),
);

const SLOT_ORDER_MAP = Object.fromEntries(
  READING_SLOTS.map((item, index) => [item.value, index]),
);

const VALID_SLOT_SET = new Set(READING_SLOTS.map((item) => item.value));

export function getSlotLabel(slot) {
  return SLOT_LABEL_MAP[slot] || 'Unknown';
}

export function sortReadingsChronologically(readings = []) {
  return [...readings].sort((a, b) => {
    const dateCompare = String(a.date).localeCompare(String(b.date));
    if (dateCompare !== 0) {
      return dateCompare;
    }
    const orderA = SLOT_ORDER_MAP[a.slot] ?? Number.MAX_SAFE_INTEGER;
    const orderB = SLOT_ORDER_MAP[b.slot] ?? Number.MAX_SAFE_INTEGER;
    return orderA - orderB;
  });
}

export function pickDefaultSlot(existingReadings = []) {
  const recordedSlots = new Set(existingReadings.map((r) => r.slot));
  const nextAvailable = READING_SLOTS.find((s) => !recordedSlots.has(s.value));
  return nextAvailable ? nextAvailable.value : READING_SLOTS[0].value;
}

export function validateReadingForm({ date, slot, glucoseLevel }) {
  const errors = {};

  if (!date || typeof date !== 'string' || !date.trim()) {
    errors.date = 'Date is required.';
  } else if (!isValidCalendarDate(date.trim())) {
    errors.date = 'Enter a valid calendar date in YYYY-MM-DD format.';
  } else if (isFutureCalendarDate(date.trim())) {
    errors.date = 'Reading date cannot be in the future.';
  }

  if (!slot || !VALID_SLOT_SET.has(slot)) {
    errors.slot = 'Please choose a reading slot.';
  }

  const rawGlucose =
    typeof glucoseLevel === 'number' ? String(glucoseLevel) : String(glucoseLevel ?? '').trim();

  if (!rawGlucose) {
    errors.glucoseLevel = 'Glucose level is required.';
  } else if (!/^-?\d+$/.test(rawGlucose)) {
    errors.glucoseLevel = 'Glucose level must be a whole number.';
  } else {
    const numericValue = Number(rawGlucose);
    if (!Number.isInteger(numericValue) || numericValue < MIN_GLUCOSE || numericValue > MAX_GLUCOSE) {
      errors.glucoseLevel = `Glucose level must be between ${MIN_GLUCOSE} and ${MAX_GLUCOSE} mg/dL.`;
    }
  }

  return errors;
}

export function formatGlucoseStat(value) {
  return typeof value === 'number' && Number.isFinite(value) ? String(value) : '—';
}
