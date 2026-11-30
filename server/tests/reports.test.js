const request = require('supertest');
const jwt = require('jsonwebtoken');

const mockReadingsStore = [];
const mockSlotOrder = ['MORNING', 'AFTER_BREAKFAST', 'AFTER_LUNCH', 'AFTER_DINNER'];

jest.mock('../src/config/prisma', () => {
  const project = (row, select) => {
    if (!select) return { ...row };
    const result = {};
    for (const [k, enabled] of Object.entries(select)) {
      if (enabled) result[k] = row[k];
    }
    return result;
  };

  const toDateStr = (d) => (d instanceof Date ? d.toISOString().slice(0, 10) : String(d).slice(0, 10));

  return {
    $connect: jest.fn(),
    $queryRaw: jest.fn(),
    $disconnect: jest.fn(),
    reading: {
      findMany: jest.fn(async ({ where = {}, orderBy = [], select }) => {
        let rows = [...mockReadingsStore];

        if (where.userId !== undefined) {
          rows = rows.filter((r) => r.userId === where.userId);
        }

        if (where.date instanceof Date) {
          const target = toDateStr(where.date);
          rows = rows.filter((r) => toDateStr(r.date) === target);
        } else if (where.date && typeof where.date === 'object') {
          if (where.date.gte instanceof Date) {
            const min = toDateStr(where.date.gte);
            rows = rows.filter((r) => toDateStr(r.date) >= min);
          }
          if (where.date.lte instanceof Date) {
            const max = toDateStr(where.date.lte);
            rows = rows.filter((r) => toDateStr(r.date) <= max);
          }
          if (where.date.lt instanceof Date) {
            const maxExcl = toDateStr(where.date.lt);
            rows = rows.filter((r) => toDateStr(r.date) < maxExcl);
          }
        }

        if (Array.isArray(orderBy) && orderBy.length > 0) {
          rows.sort((a, b) => {
            const dateDiff = toDateStr(b.date).localeCompare(toDateStr(a.date));
            if (dateDiff !== 0) return dateDiff;
            return mockSlotOrder.indexOf(a.slot) - mockSlotOrder.indexOf(b.slot);
          });
        }

        return rows.map((r) => project(r, select));
      }),
    },
  };
});

const app = require('../src/index');

describe('Blood Glucose Reports API (/api/reports)', () => {
  const originalEnv = { ...process.env };
  const TEST_JWT_SECRET = 'test_sweety_jwt_secret_for_reports';
  const USER_A_ID = '11111111-1111-4111-8111-111111111111';
  const USER_B_ID = '22222222-2222-4222-8222-222222222222';

  const seedReading = ({ userId, date, slot, glucoseLevel }) => {
    const [y, m, d] = date.split('-').map(Number);
    const now = new Date();
    mockReadingsStore.push({
      id: require('crypto').randomUUID(),
      userId,
      date: new Date(Date.UTC(y, m - 1, d)),
      slot,
      glucoseLevel,
      createdAt: now,
      updatedAt: now,
    });
  };

  const signFor = (userId) =>
    jwt.sign({}, TEST_JWT_SECRET, {
      algorithm: 'HS256',
      subject: userId,
      expiresIn: '1h',
    });

  const withMockedClock = async (isoUtcTimestamp, fn) => {
    jest.useFakeTimers({
      doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'],
    });
    try {
      jest.setSystemTime(new Date(isoUtcTimestamp));
      return await fn();
    } finally {
      jest.useRealTimers();
    }
  };

  beforeEach(() => {
    mockReadingsStore.length = 0;
    jest.clearAllMocks();
    process.env.JWT_SECRET = TEST_JWT_SECRET;
    process.env.JWT_EXPIRES_IN = '1h';
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  describe('Authentication enforcement', () => {
    it('rejects unauthenticated requests on all report endpoints with 401', async () => {
      const responses = await Promise.all([
        request(app).get('/api/reports/daily'),
        request(app).get('/api/reports/month-to-date'),
        request(app).get('/api/reports/previous-month'),
      ]);

      for (const res of responses) {
        expect(res.status).toBe(401);
        expect(res.body.success).toBe(false);
      }
    });
  });

  describe('GET /api/reports/daily', () => {
    it('defaults to today in Asia/Kolkata even during UTC previous-day window', async () => {
      // 2026-11-29T20:00:00Z is 2026-11-29 in UTC, 2026-11-30 01:30 in Asia/Kolkata
      await withMockedClock('2026-11-29T20:00:00.000Z', async () => {
        const tokenA = signFor(USER_A_ID);
        seedReading({ userId: USER_A_ID, date: '2026-11-30', slot: 'AFTER_DINNER', glucoseLevel: 141 });
        seedReading({ userId: USER_A_ID, date: '2026-11-30', slot: 'MORNING', glucoseLevel: 100 });
        seedReading({ userId: USER_A_ID, date: '2026-11-29', slot: 'MORNING', glucoseLevel: 90 });

        const res = await request(app)
          .get('/api/reports/daily')
          .set('Authorization', `Bearer ${tokenA}`);

        expect(res.status).toBe(200);
        expect(res.body).toEqual({
          success: true,
          period: {
            startDate: '2026-11-30',
            endDate: '2026-11-30',
            label: 'Daily (2026-11-30)',
          },
          summary: {
            readingCount: 2,
            daysWithReadings: 1,
            averageGlucose: 120.5,
            minimumGlucose: 100,
            maximumGlucose: 141,
          },
          readings: expect.arrayContaining([
            expect.objectContaining({ date: '2026-11-30', slot: 'MORNING', glucoseLevel: 100 }),
            expect.objectContaining({ date: '2026-11-30', slot: 'AFTER_DINNER', glucoseLevel: 141 }),
          ]),
          dailyBreakdown: [
            {
              date: '2026-11-30',
              readingCount: 2,
              averageGlucose: 120.5,
              minimumGlucose: 100,
              maximumGlucose: 141,
            },
          ],
        });
        expect(res.body.readings.map((r) => r.slot)).toEqual(['MORNING', 'AFTER_DINNER']);
      });
    });

    it('accepts a valid explicit date=YYYY-MM-DD including leap day', async () => {
      await withMockedClock('2026-11-29T10:00:00.000Z', async () => {
        const tokenA = signFor(USER_A_ID);
        seedReading({ userId: USER_A_ID, date: '2024-02-29', slot: 'MORNING', glucoseLevel: 98 });

        const res = await request(app)
          .get('/api/reports/daily?date=2024-02-29')
          .set('Authorization', `Bearer ${tokenA}`);

        expect(res.status).toBe(200);
        expect(res.body.period).toEqual({
          startDate: '2024-02-29',
          endDate: '2024-02-29',
          label: 'Daily (2024-02-29)',
        });
        expect(res.body.readings).toHaveLength(1);
        expect(res.body.readings[0].date).toBe('2024-02-29');
      });
    });

    it('rejects malformed, impossible, and future dates with 400', async () => {
      await withMockedClock('2026-11-29T10:00:00.000Z', async () => {
        const tokenA = signFor(USER_A_ID);
        const badDates = [
          '2026-02-30',
          '2025-02-29',
          '2026/11/29',
          '2026-11-29T10:00:00Z',
          '',
          '2026-11-30',
          '2099-01-01',
        ];

        for (const date of badDates) {
          const res = await request(app)
            .get(`/api/reports/daily?date=${encodeURIComponent(date)}`)
            .set('Authorization', `Bearer ${tokenA}`);

          expect(res.status).toBe(400);
          expect(res.body.success).toBe(false);
        }
      });
    });
  });

  describe('GET /api/reports/month-to-date', () => {
    it('includes first day through today in APP_TIMEZONE, excludes previous month and future dates, and averages across all readings', async () => {
      await withMockedClock('2026-11-15T12:00:00.000Z', async () => {
        const tokenA = signFor(USER_A_ID);

        // Previous month & future rows must be excluded
        seedReading({ userId: USER_A_ID, date: '2026-10-31', slot: 'MORNING', glucoseLevel: 500 });
        seedReading({ userId: USER_A_ID, date: '2026-11-16', slot: 'MORNING', glucoseLevel: 550 });

        // Day 1 (1 reading = 100)
        seedReading({ userId: USER_A_ID, date: '2026-11-01', slot: 'MORNING', glucoseLevel: 100 });
        // Day 15 (3 readings = 200, 200, 200) -> overall avg = 700/4 = 175 (NOT (100+200)/2 = 150)
        seedReading({ userId: USER_A_ID, date: '2026-11-15', slot: 'AFTER_DINNER', glucoseLevel: 200 });
        seedReading({ userId: USER_A_ID, date: '2026-11-15', slot: 'MORNING', glucoseLevel: 200 });
        seedReading({ userId: USER_A_ID, date: '2026-11-15', slot: 'AFTER_LUNCH', glucoseLevel: 200 });

        const res = await request(app)
          .get('/api/reports/month-to-date')
          .set('Authorization', `Bearer ${tokenA}`);

        expect(res.status).toBe(200);
        expect(res.body.period).toEqual({
          startDate: '2026-11-01',
          endDate: '2026-11-15',
          label: 'November 2026 (Month-to-Date)',
        });
        expect(res.body.summary).toEqual({
          readingCount: 4,
          daysWithReadings: 2,
          averageGlucose: 175,
          minimumGlucose: 100,
          maximumGlucose: 200,
        });
        expect(res.body.readings.map((r) => [r.date, r.slot])).toEqual([
          ['2026-11-15', 'MORNING'],
          ['2026-11-15', 'AFTER_LUNCH'],
          ['2026-11-15', 'AFTER_DINNER'],
          ['2026-11-01', 'MORNING'],
        ]);
        expect(res.body.dailyBreakdown).toEqual([
          {
            date: '2026-11-15',
            readingCount: 3,
            averageGlucose: 200,
            minimumGlucose: 200,
            maximumGlucose: 200,
          },
          {
            date: '2026-11-01',
            readingCount: 1,
            averageGlucose: 100,
            minimumGlucose: 100,
            maximumGlucose: 100,
          },
        ]);
      });
    });

    it('rounds averageGlucose consistently to one decimal place', async () => {
      await withMockedClock('2026-11-10T10:00:00.000Z', async () => {
        const tokenA = signFor(USER_A_ID);
        seedReading({ userId: USER_A_ID, date: '2026-11-05', slot: 'MORNING', glucoseLevel: 100 });
        seedReading({ userId: USER_A_ID, date: '2026-11-05', slot: 'AFTER_BREAKFAST', glucoseLevel: 101 });
        seedReading({ userId: USER_A_ID, date: '2026-11-06', slot: 'MORNING', glucoseLevel: 101 });

        const res = await request(app)
          .get('/api/reports/month-to-date')
          .set('Authorization', `Bearer ${tokenA}`);

        expect(res.status).toBe(200);
        // 302 / 3 = 100.6666... -> 100.7
        expect(res.body.summary.averageGlucose).toBe(100.7);
      });
    });

    it('uses exact half-up rounding at a 0.05 tenth boundary (2003 / 20 = 100.15 -> 100.2)', async () => {
      await withMockedClock('2026-11-20T10:00:00.000Z', async () => {
        const tokenA = signFor(USER_A_ID);
        const slots = ['MORNING', 'AFTER_BREAKFAST', 'AFTER_LUNCH', 'AFTER_DINNER'];

        // 5 days * 4 slots = 20 readings: 17 * 100 + 3 * 101 = 2003
        for (let day = 1; day <= 5; day += 1) {
          const date = `2026-11-0${day}`;
          for (let s = 0; s < slots.length; s += 1) {
            const index = (day - 1) * 4 + s;
            seedReading({
              userId: USER_A_ID,
              date,
              slot: slots[s],
              glucoseLevel: index < 3 ? 101 : 100,
            });
          }
        }

        const res = await request(app)
          .get('/api/reports/month-to-date')
          .set('Authorization', `Bearer ${tokenA}`);

        expect(res.status).toBe(200);
        expect(res.body.summary.readingCount).toBe(20);
        expect(res.body.summary.averageGlucose).toBe(100.2);
      });
    });
  });

  describe('GET /api/reports/previous-month', () => {
    it('includes first and last day of previous month and handles leap February', async () => {
      await withMockedClock('2024-03-10T10:00:00.000Z', async () => {
        const tokenA = signFor(USER_A_ID);
        seedReading({ userId: USER_A_ID, date: '2024-01-31', slot: 'MORNING', glucoseLevel: 90 });
        seedReading({ userId: USER_A_ID, date: '2024-02-01', slot: 'MORNING', glucoseLevel: 100 });
        seedReading({ userId: USER_A_ID, date: '2024-02-29', slot: 'AFTER_DINNER', glucoseLevel: 140 });
        seedReading({ userId: USER_A_ID, date: '2024-03-01', slot: 'MORNING', glucoseLevel: 110 });

        const res = await request(app)
          .get('/api/reports/previous-month')
          .set('Authorization', `Bearer ${tokenA}`);

        expect(res.status).toBe(200);
        expect(res.body.period).toEqual({
          startDate: '2024-02-01',
          endDate: '2024-02-29',
          label: 'February 2024',
        });
        expect(res.body.summary).toEqual({
          readingCount: 2,
          daysWithReadings: 2,
          averageGlucose: 120,
          minimumGlucose: 100,
          maximumGlucose: 140,
        });
        expect(res.body.readings.map((r) => r.date)).toEqual(['2024-02-29', '2024-02-01']);
      });
    });

    it('handles January-to-December year rollover accurately', async () => {
      await withMockedClock('2026-01-05T10:00:00.000Z', async () => {
        const tokenA = signFor(USER_A_ID);
        seedReading({ userId: USER_A_ID, date: '2025-11-30', slot: 'MORNING', glucoseLevel: 88 });
        seedReading({ userId: USER_A_ID, date: '2025-12-01', slot: 'MORNING', glucoseLevel: 105 });
        seedReading({ userId: USER_A_ID, date: '2025-12-31', slot: 'AFTER_DINNER', glucoseLevel: 155 });
        seedReading({ userId: USER_A_ID, date: '2026-01-01', slot: 'MORNING', glucoseLevel: 112 });

        const res = await request(app)
          .get('/api/reports/previous-month')
          .set('Authorization', `Bearer ${tokenA}`);

        expect(res.status).toBe(200);
        expect(res.body.period).toEqual({
          startDate: '2025-12-01',
          endDate: '2025-12-31',
          label: 'December 2025',
        });
        expect(res.body.summary).toEqual({
          readingCount: 2,
          daysWithReadings: 2,
          averageGlucose: 130,
          minimumGlucose: 105,
          maximumGlucose: 155,
        });
        expect(res.body.dailyBreakdown.map((d) => d.date)).toEqual(['2025-12-31', '2025-12-01']);
      });
    });

    it('uses December 1 in Asia/Kolkata during 2026-11-30T20:00:00.000Z across daily, month-to-date, and previous-month', async () => {
      // 2026-11-30T20:00:00.000Z is Nov 30 in UTC, but Dec 1 01:30 in Asia/Kolkata
      await withMockedClock('2026-11-30T20:00:00.000Z', async () => {
        const tokenA = signFor(USER_A_ID);

        seedReading({ userId: USER_A_ID, date: '2026-10-31', slot: 'MORNING', glucoseLevel: 92 });
        seedReading({ userId: USER_A_ID, date: '2026-11-01', slot: 'MORNING', glucoseLevel: 100 });
        seedReading({ userId: USER_A_ID, date: '2026-11-30', slot: 'AFTER_DINNER', glucoseLevel: 140 });
        seedReading({ userId: USER_A_ID, date: '2026-12-01', slot: 'MORNING', glucoseLevel: 108 });

        const dailyRes = await request(app)
          .get('/api/reports/daily')
          .set('Authorization', `Bearer ${tokenA}`);
        expect(dailyRes.status).toBe(200);
        expect(dailyRes.body.period).toEqual({
          startDate: '2026-12-01',
          endDate: '2026-12-01',
          label: 'Daily (2026-12-01)',
        });
        expect(dailyRes.body.summary.readingCount).toBe(1);
        expect(dailyRes.body.readings[0].date).toBe('2026-12-01');

        const mtdRes = await request(app)
          .get('/api/reports/month-to-date')
          .set('Authorization', `Bearer ${tokenA}`);
        expect(mtdRes.status).toBe(200);
        expect(mtdRes.body.period).toEqual({
          startDate: '2026-12-01',
          endDate: '2026-12-01',
          label: 'December 2026 (Month-to-Date)',
        });
        expect(mtdRes.body.summary.readingCount).toBe(1);
        expect(mtdRes.body.readings.map((r) => r.date)).toEqual(['2026-12-01']);

        const prevRes = await request(app)
          .get('/api/reports/previous-month')
          .set('Authorization', `Bearer ${tokenA}`);
        expect(prevRes.status).toBe(200);
        expect(prevRes.body.period).toEqual({
          startDate: '2026-11-01',
          endDate: '2026-11-30',
          label: 'November 2026',
        });
        expect(prevRes.body.summary.readingCount).toBe(2);
        expect(prevRes.body.readings.map((r) => r.date)).toEqual(['2026-11-30', '2026-11-01']);
      });
    });
  });

  describe('Empty periods & User isolation across all reports', () => {
    it('returns null summary metrics and empty arrays when there are no readings in any report', async () => {
      await withMockedClock('2026-11-29T10:00:00.000Z', async () => {
        const tokenA = signFor(USER_A_ID);

        for (const path of [
          '/api/reports/daily',
          '/api/reports/month-to-date',
          '/api/reports/previous-month',
        ]) {
          const res = await request(app)
            .get(path)
            .set('Authorization', `Bearer ${tokenA}`);

          expect(res.status).toBe(200);
          expect(res.body.success).toBe(true);
          expect(res.body.summary).toEqual({
            readingCount: 0,
            daysWithReadings: 0,
            averageGlucose: null,
            minimumGlucose: null,
            maximumGlucose: null,
          });
          expect(res.body.readings).toEqual([]);
          expect(res.body.dailyBreakdown).toEqual([]);
        }
      });
    });

    it('isolates User A from User B readings and ignores userId query spoofing', async () => {
      await withMockedClock('2026-11-29T10:00:00.000Z', async () => {
        const tokenA = signFor(USER_A_ID);

        seedReading({ userId: USER_A_ID, date: '2026-11-29', slot: 'MORNING', glucoseLevel: 100 });
        seedReading({ userId: USER_A_ID, date: '2026-10-15', slot: 'MORNING', glucoseLevel: 110 });

        // User B readings must never appear in User A's reports
        seedReading({ userId: USER_B_ID, date: '2026-11-29', slot: 'AFTER_LUNCH', glucoseLevel: 250 });
        seedReading({ userId: USER_B_ID, date: '2026-11-10', slot: 'MORNING', glucoseLevel: 300 });
        seedReading({ userId: USER_B_ID, date: '2026-10-15', slot: 'AFTER_DINNER', glucoseLevel: 280 });

        const dailyRes = await request(app)
          .get(`/api/reports/daily?userId=${USER_B_ID}`)
          .set('Authorization', `Bearer ${tokenA}`);
        expect(dailyRes.status).toBe(200);
        expect(dailyRes.body.summary.readingCount).toBe(1);
        expect(dailyRes.body.readings.every((r) => r.userId === USER_A_ID)).toBe(true);

        const mtdRes = await request(app)
          .get(`/api/reports/month-to-date?userId=${USER_B_ID}`)
          .set('Authorization', `Bearer ${tokenA}`);
        expect(mtdRes.status).toBe(200);
        expect(mtdRes.body.summary.readingCount).toBe(1);
        expect(mtdRes.body.summary.maximumGlucose).toBe(100);

        const prevRes = await request(app)
          .get(`/api/reports/previous-month?userId=${USER_B_ID}`)
          .set('Authorization', `Bearer ${tokenA}`);
        expect(prevRes.status).toBe(200);
        expect(prevRes.body.summary.readingCount).toBe(1);
        expect(prevRes.body.summary.maximumGlucose).toBe(110);
      });
    });
  });

  describe('Selected historical date reporting (?date=YYYY-MM-DD)', () => {
    it('evaluates daily, month-to-date, and previous-month strictly relative to a historical selected date', async () => {
      await withMockedClock('2026-11-30T10:00:00.000Z', async () => {
        const tokenA = signFor(USER_A_ID);

        // Out-of-range months and later October dates after 2026-10-15
        seedReading({ userId: USER_A_ID, date: '2026-08-31', slot: 'MORNING', glucoseLevel: 400 });
        seedReading({ userId: USER_A_ID, date: '2026-09-01', slot: 'MORNING', glucoseLevel: 90 });
        seedReading({ userId: USER_A_ID, date: '2026-09-30', slot: 'AFTER_DINNER', glucoseLevel: 150 });
        seedReading({ userId: USER_A_ID, date: '2026-10-01', slot: 'MORNING', glucoseLevel: 100 });
        seedReading({ userId: USER_A_ID, date: '2026-10-15', slot: 'MORNING', glucoseLevel: 110 });
        seedReading({ userId: USER_A_ID, date: '2026-10-15', slot: 'AFTER_LUNCH', glucoseLevel: 130 });
        seedReading({ userId: USER_A_ID, date: '2026-10-16', slot: 'MORNING', glucoseLevel: 500 });
        seedReading({ userId: USER_A_ID, date: '2026-10-31', slot: 'MORNING', glucoseLevel: 520 });
        seedReading({ userId: USER_A_ID, date: '2026-11-30', slot: 'MORNING', glucoseLevel: 540 });

        const selected = '2026-10-15';

        const dailyRes = await request(app)
          .get(`/api/reports/daily?date=${selected}`)
          .set('Authorization', `Bearer ${tokenA}`);
        expect(dailyRes.status).toBe(200);
        expect(dailyRes.body.period).toEqual({
          startDate: '2026-10-15',
          endDate: '2026-10-15',
          label: 'Daily (2026-10-15)',
        });
        expect(dailyRes.body.summary).toEqual({
          readingCount: 2,
          daysWithReadings: 1,
          averageGlucose: 120,
          minimumGlucose: 110,
          maximumGlucose: 130,
        });

        const mtdRes = await request(app)
          .get(`/api/reports/month-to-date?date=${selected}`)
          .set('Authorization', `Bearer ${tokenA}`);
        expect(mtdRes.status).toBe(200);
        expect(mtdRes.body.period).toEqual({
          startDate: '2026-10-01',
          endDate: '2026-10-15',
          label: 'October 2026 (Month-to-Date)',
        });
        expect(mtdRes.body.summary).toEqual({
          readingCount: 3,
          daysWithReadings: 2,
          averageGlucose: 113.3,
          minimumGlucose: 100,
          maximumGlucose: 130,
        });
        expect(mtdRes.body.readings.map((r) => r.date)).toEqual([
          '2026-10-15',
          '2026-10-15',
          '2026-10-01',
        ]);

        const prevRes = await request(app)
          .get(`/api/reports/previous-month?date=${selected}`)
          .set('Authorization', `Bearer ${tokenA}`);
        expect(prevRes.status).toBe(200);
        expect(prevRes.body.period).toEqual({
          startDate: '2026-09-01',
          endDate: '2026-09-30',
          label: 'September 2026',
        });
        expect(prevRes.body.summary).toEqual({
          readingCount: 2,
          daysWithReadings: 2,
          averageGlucose: 120,
          minimumGlucose: 90,
          maximumGlucose: 150,
        });
        expect(prevRes.body.readings.map((r) => r.date)).toEqual(['2026-09-30', '2026-09-01']);
      });
    });

    it('handles January year rollover relative to a selected date', async () => {
      await withMockedClock('2026-11-30T10:00:00.000Z', async () => {
        const tokenA = signFor(USER_A_ID);

        seedReading({ userId: USER_A_ID, date: '2025-11-30', slot: 'MORNING', glucoseLevel: 85 });
        seedReading({ userId: USER_A_ID, date: '2025-12-01', slot: 'MORNING', glucoseLevel: 102 });
        seedReading({ userId: USER_A_ID, date: '2025-12-31', slot: 'AFTER_DINNER', glucoseLevel: 148 });
        seedReading({ userId: USER_A_ID, date: '2026-01-01', slot: 'MORNING', glucoseLevel: 96 });
        seedReading({ userId: USER_A_ID, date: '2026-01-10', slot: 'AFTER_LUNCH', glucoseLevel: 134 });
        seedReading({ userId: USER_A_ID, date: '2026-01-11', slot: 'MORNING', glucoseLevel: 499 });

        const mtdRes = await request(app)
          .get('/api/reports/month-to-date?date=2026-01-10')
          .set('Authorization', `Bearer ${tokenA}`);
        expect(mtdRes.status).toBe(200);
        expect(mtdRes.body.period).toEqual({
          startDate: '2026-01-01',
          endDate: '2026-01-10',
          label: 'January 2026 (Month-to-Date)',
        });
        expect(mtdRes.body.summary).toEqual({
          readingCount: 2,
          daysWithReadings: 2,
          averageGlucose: 115,
          minimumGlucose: 96,
          maximumGlucose: 134,
        });

        const prevRes = await request(app)
          .get('/api/reports/previous-month?date=2026-01-10')
          .set('Authorization', `Bearer ${tokenA}`);
        expect(prevRes.status).toBe(200);
        expect(prevRes.body.period).toEqual({
          startDate: '2025-12-01',
          endDate: '2025-12-31',
          label: 'December 2025',
        });
        expect(prevRes.body.summary).toEqual({
          readingCount: 2,
          daysWithReadings: 2,
          averageGlucose: 125,
          minimumGlucose: 102,
          maximumGlucose: 148,
        });
      });
    });

    it('handles leap-year and non-leap-year February bounds for selected historical dates', async () => {
      await withMockedClock('2026-11-30T10:00:00.000Z', async () => {
        const tokenA = signFor(USER_A_ID);

        seedReading({ userId: USER_A_ID, date: '2024-02-01', slot: 'MORNING', glucoseLevel: 100 });
        seedReading({ userId: USER_A_ID, date: '2024-02-29', slot: 'AFTER_DINNER', glucoseLevel: 140 });
        seedReading({ userId: USER_A_ID, date: '2025-02-01', slot: 'MORNING', glucoseLevel: 104 });
        seedReading({ userId: USER_A_ID, date: '2025-02-28', slot: 'AFTER_DINNER', glucoseLevel: 136 });

        const leapMtdRes = await request(app)
          .get('/api/reports/month-to-date?date=2024-02-29')
          .set('Authorization', `Bearer ${tokenA}`);
        expect(leapMtdRes.status).toBe(200);
        expect(leapMtdRes.body.period).toEqual({
          startDate: '2024-02-01',
          endDate: '2024-02-29',
          label: 'February 2024 (Month-to-Date)',
        });
        expect(leapMtdRes.body.summary.readingCount).toBe(2);

        const leapPrevRes = await request(app)
          .get('/api/reports/previous-month?date=2024-03-10')
          .set('Authorization', `Bearer ${tokenA}`);
        expect(leapPrevRes.status).toBe(200);
        expect(leapPrevRes.body.period).toEqual({
          startDate: '2024-02-01',
          endDate: '2024-02-29',
          label: 'February 2024',
        });
        expect(leapPrevRes.body.summary.readingCount).toBe(2);

        const nonLeapPrevRes = await request(app)
          .get('/api/reports/previous-month?date=2025-03-10')
          .set('Authorization', `Bearer ${tokenA}`);
        expect(nonLeapPrevRes.status).toBe(200);
        expect(nonLeapPrevRes.body.period).toEqual({
          startDate: '2025-02-01',
          endDate: '2025-02-28',
          label: 'February 2025',
        });
        expect(nonLeapPrevRes.body.summary.readingCount).toBe(2);
      });
    });

    it('returns empty states for a historical selected date with no readings in scope', async () => {
      await withMockedClock('2026-11-30T10:00:00.000Z', async () => {
        const tokenA = signFor(USER_A_ID);
        seedReading({ userId: USER_A_ID, date: '2026-11-30', slot: 'MORNING', glucoseLevel: 100 });

        for (const path of [
          '/api/reports/daily?date=2026-06-15',
          '/api/reports/month-to-date?date=2026-06-15',
          '/api/reports/previous-month?date=2026-06-15',
        ]) {
          const res = await request(app)
            .get(path)
            .set('Authorization', `Bearer ${tokenA}`);

          expect(res.status).toBe(200);
          expect(res.body.summary).toEqual({
            readingCount: 0,
            daysWithReadings: 0,
            averageGlucose: null,
            minimumGlucose: null,
            maximumGlucose: null,
          });
          expect(res.body.readings).toEqual([]);
          expect(res.body.dailyBreakdown).toEqual([]);
        }
      });
    });

    it('rejects malformed, impossible, and future dates with 400 across month-to-date and previous-month', async () => {
      await withMockedClock('2026-11-29T10:00:00.000Z', async () => {
        const tokenA = signFor(USER_A_ID);
        const badDates = [
          '2026-02-30',
          '2025-02-29',
          '2026/11/29',
          '',
          '2026-11-30',
          '2099-01-01',
        ];

        for (const endpoint of ['/api/reports/month-to-date', '/api/reports/previous-month']) {
          for (const date of badDates) {
            const res = await request(app)
              .get(`${endpoint}?date=${encodeURIComponent(date)}`)
              .set('Authorization', `Bearer ${tokenA}`);

            expect(res.status).toBe(400);
            expect(res.body.success).toBe(false);
          }
        }
      });
    });
  });
});
