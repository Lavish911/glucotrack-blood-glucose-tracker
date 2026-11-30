const config = require('../src/config');
const prisma = require('../src/config/prisma');
const { hashPassword } = require('../src/utils/password');
const { normalizeEmail } = require('../src/services/authService');
const { getTodayDateString, parseCalendarDate } = require('../src/services/readingService');

const DEMO_USER = {
  name: 'GlucoTrack Demo',
  email: 'demo@sweety.local',
  // Intentional dev/demo password reset on re-seed so documented demo login remains usable.
  password: 'SweetyDemo2026!',
};

function formatCalendarDate(year, month, day) {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function getDaysInMonth(year, month) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/**
 * Builds representative, non-future demo readings across today, earlier in the
 * current calendar month (when day > 1), and the previous calendar month using
 * the configured APP_TIMEZONE.
 */
function buildDemoReadings(todayStr) {
  const [year, month, day] = todayStr.split('-').map(Number);

  const plan = [
    // Today (multiple slots)
    { date: todayStr, slot: 'MORNING', glucoseLevel: 98 },
    { date: todayStr, slot: 'AFTER_BREAKFAST', glucoseLevel: 134 },
    { date: todayStr, slot: 'AFTER_LUNCH', glucoseLevel: 126 },
  ];

  // Earlier day(s) in current month only when today is not the 1st of the month
  if (day >= 2) {
    const firstOfMonth = formatCalendarDate(year, month, 1);
    plan.push(
      { date: firstOfMonth, slot: 'MORNING', glucoseLevel: 95 },
      { date: firstOfMonth, slot: 'AFTER_DINNER', glucoseLevel: 142 },
    );
  }

  if (day >= 4) {
    const midMonthDay = Math.min(day - 2, 15);
    const midMonthDate = formatCalendarDate(year, month, midMonthDay);
    plan.push(
      { date: midMonthDate, slot: 'MORNING', glucoseLevel: 101 },
      { date: midMonthDate, slot: 'AFTER_LUNCH', glucoseLevel: 131 },
      { date: midMonthDate, slot: 'AFTER_DINNER', glucoseLevel: 138 },
    );
  }

  // Previous calendar month (handles January -> December of prior year)
  const prevYear = month === 1 ? year - 1 : year;
  const prevMonth = month === 1 ? 12 : month - 1;
  const prevMonthDays = getDaysInMonth(prevYear, prevMonth);

  const prevEarlyDate = formatCalendarDate(prevYear, prevMonth, 5);
  const prevMidDate = formatCalendarDate(prevYear, prevMonth, Math.min(18, prevMonthDays));
  const prevEndDate = formatCalendarDate(prevYear, prevMonth, prevMonthDays);

  plan.push(
    { date: prevEarlyDate, slot: 'MORNING', glucoseLevel: 94 },
    { date: prevEarlyDate, slot: 'AFTER_LUNCH', glucoseLevel: 129 },
    { date: prevMidDate, slot: 'AFTER_BREAKFAST', glucoseLevel: 136 },
    { date: prevMidDate, slot: 'AFTER_DINNER', glucoseLevel: 144 },
    { date: prevEndDate, slot: 'MORNING', glucoseLevel: 97 },
  );

  return plan;
}

async function seedDatabase() {
  const dbCheck = config.validateDatabaseUrl();
  if (!dbCheck.valid) {
    throw new Error(dbCheck.error);
  }

  const normalizedEmail = normalizeEmail(DEMO_USER.email);
  const passwordHash = await hashPassword(DEMO_USER.password);

  // Upsert resets the demo account password intentionally so the documented demo
  // credentials always remain valid after re-seeding without touching other users.
  const demoUser = await prisma.user.upsert({
    where: { email: normalizedEmail },
    update: {
      name: DEMO_USER.name,
      password: passwordHash,
    },
    create: {
      name: DEMO_USER.name,
      email: normalizedEmail,
      password: passwordHash,
    },
    select: {
      id: true,
      name: true,
      email: true,
    },
  });

  const todayStr = getTodayDateString(new Date(), config.appTimezone);
  const readingPlan = buildDemoReadings(todayStr);

  for (const entry of readingPlan) {
    const calendarDate = parseCalendarDate(entry.date, { disallowFuture: true });

    await prisma.reading.upsert({
      where: {
        userId_date_slot: {
          userId: demoUser.id,
          date: calendarDate,
          slot: entry.slot,
        },
      },
      update: {
        glucoseLevel: entry.glucoseLevel,
      },
      create: {
        userId: demoUser.id,
        date: calendarDate,
        slot: entry.slot,
        glucoseLevel: entry.glucoseLevel,
      },
      select: {
        id: true,
      },
    });
  }

  console.log(
    `[Sweety] Seed complete: ${demoUser.email} (${readingPlan.length} readings across ${config.appTimezone} up to ${todayStr}).`,
  );
}

async function run() {
  try {
    await seedDatabase();
  } catch (err) {
    console.error(`[Sweety] Seed failed: ${err.message}`);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  run();
}

module.exports = {
  buildDemoReadings,
  seedDatabase,
};
