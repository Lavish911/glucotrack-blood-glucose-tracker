const request = require('supertest');
const jwt = require('jsonwebtoken');

const mockReadingsStore = new Map();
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

  const hasDuplicate = (userId, date, slot, excludeId = null) => {
    const dateKey = toDateStr(date);
    for (const r of mockReadingsStore.values()) {
      if (
        r.id !== excludeId &&
        r.userId === userId &&
        toDateStr(r.date) === dateKey &&
        r.slot === slot
      ) {
        return true;
      }
    }
    return false;
  };

  return {
    $connect: jest.fn(),
    $queryRaw: jest.fn(),
    $disconnect: jest.fn(),
    reading: {
      create: jest.fn(async ({ data, select }) => {
        if (hasDuplicate(data.userId, data.date, data.slot)) {
          throw Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });
        }
        const now = new Date();
        const created = {
          id: require('crypto').randomUUID(),
          userId: data.userId,
          date: data.date,
          slot: data.slot,
          glucoseLevel: data.glucoseLevel,
          createdAt: now,
          updatedAt: now,
        };
        mockReadingsStore.set(created.id, created);
        return project(created, select);
      }),

      findMany: jest.fn(async ({ where = {}, orderBy = [], select }) => {
        let rows = Array.from(mockReadingsStore.values());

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
          if (where.date.lt instanceof Date) {
            const max = toDateStr(where.date.lt);
            rows = rows.filter((r) => toDateStr(r.date) < max);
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

      findUnique: jest.fn(async ({ where = {}, select }) => {
        const found = mockReadingsStore.get(where.id);
        if (!found) return null;
        if (where.userId !== undefined && found.userId !== where.userId) {
          return null;
        }
        return project(found, select);
      }),

      update: jest.fn(async ({ where = {}, data = {}, select }) => {
        const existing = mockReadingsStore.get(where.id);
        if (!existing || (where.userId !== undefined && existing.userId !== where.userId)) {
          throw Object.assign(new Error('Record to update not found'), { code: 'P2025' });
        }

        const nextDate = data.date !== undefined ? data.date : existing.date;
        const nextSlot = data.slot !== undefined ? data.slot : existing.slot;

        if (hasDuplicate(existing.userId, nextDate, nextSlot, existing.id)) {
          throw Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });
        }

        const updated = {
          ...existing,
          ...data,
          updatedAt: new Date(),
        };
        mockReadingsStore.set(updated.id, updated);
        return project(updated, select);
      }),

      delete: jest.fn(async ({ where = {}, select }) => {
        const existing = mockReadingsStore.get(where.id);
        if (!existing || (where.userId !== undefined && existing.userId !== where.userId)) {
          throw Object.assign(new Error('Record to delete not found'), { code: 'P2025' });
        }
        mockReadingsStore.delete(existing.id);
        return project(existing, select);
      }),
    },
  };
});

const prisma = require('../src/config/prisma');
const app = require('../src/index');

describe('Blood Glucose Readings API (/api/readings)', () => {
  const originalEnv = { ...process.env };
  const TEST_JWT_SECRET = 'test_sweety_jwt_secret_for_readings';
  const USER_A_ID = '11111111-1111-4111-8111-111111111111';
  const USER_B_ID = '22222222-2222-4222-8222-222222222222';

  let tokenA;
  let tokenB;

  const formatInKolkata = (d) => {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(d);
    const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
    return `${map.year}-${map.month}-${map.day}`;
  };
  const todayUtc = () => formatInKolkata(new Date());
  const offsetDaysUtc = (days) => {
    const [y, m, d] = todayUtc().split('-').map(Number);
    const shifted = new Date(Date.UTC(y, m - 1, d + days));
    return shifted.toISOString().slice(0, 10);
  };

  beforeEach(() => {
    mockReadingsStore.clear();
    jest.clearAllMocks();
    process.env.JWT_SECRET = TEST_JWT_SECRET;
    process.env.JWT_EXPIRES_IN = '1h';

    tokenA = jwt.sign({}, TEST_JWT_SECRET, {
      algorithm: 'HS256',
      subject: USER_A_ID,
      expiresIn: '1h',
    });
    tokenB = jwt.sign({}, TEST_JWT_SECRET, {
      algorithm: 'HS256',
      subject: USER_B_ID,
      expiresIn: '1h',
    });
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  describe('Authentication enforcement', () => {
    it('rejects unauthenticated requests across all reading endpoints with 401', async () => {
      const dummyId = '33333333-3333-4333-8333-333333333333';

      const responses = await Promise.all([
        request(app).post('/api/readings').send({
          date: todayUtc(),
          slot: 'MORNING',
          glucoseLevel: 100,
        }),
        request(app).get('/api/readings'),
        request(app).get(`/api/readings/${dummyId}`),
        request(app).patch(`/api/readings/${dummyId}`).send({ glucoseLevel: 110 }),
        request(app).delete(`/api/readings/${dummyId}`),
      ]);

      for (const res of responses) {
        expect(res.status).toBe(401);
        expect(res.body.success).toBe(false);
      }
    });
  });

  describe('POST /api/readings & GET /api/readings', () => {
    it('creates readings and lists them ordered by date desc, then slot asc', async () => {
      const today = todayUtc();
      const yesterday = offsetDaysUtc(-1);

      const createDinner = await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ date: today, slot: 'AFTER_DINNER', glucoseLevel: 600 });

      const createMorning = await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ date: today, slot: 'MORNING', glucoseLevel: 40 });

      const createYesterdayLunch = await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ date: yesterday, slot: 'AFTER_LUNCH', glucoseLevel: 145 });

      expect(createDinner.status).toBe(201);
      expect(createDinner.body).toEqual(
        expect.objectContaining({
          success: true,
          message: 'Reading created successfully',
          reading: expect.objectContaining({
            id: expect.any(String),
            userId: USER_A_ID,
            date: today,
            slot: 'AFTER_DINNER',
            glucoseLevel: 600,
          }),
        })
      );
      expect(createMorning.status).toBe(201);
      expect(createMorning.body.reading.glucoseLevel).toBe(40);
      expect(createYesterdayLunch.status).toBe(201);

      const listRes = await request(app)
        .get('/api/readings')
        .set('Authorization', `Bearer ${tokenA}`);

      expect(listRes.status).toBe(200);
      expect(listRes.body.success).toBe(true);
      expect(listRes.body.readings).toHaveLength(3);
      expect(listRes.body.readings.map((r) => [r.date, r.slot])).toEqual([
        [today, 'MORNING'],
        [today, 'AFTER_DINNER'],
        [yesterday, 'AFTER_LUNCH'],
      ]);
    });

    it('returns an empty array when the authenticated user has no readings', async () => {
      const res = await request(app)
        .get('/api/readings')
        .set('Authorization', `Bearer ${tokenA}`);

      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        success: true,
        readings: [],
      });
    });

    it('orders all four slots on the same date in enum ascending order', async () => {
      const today = todayUtc();
      const scrambled = [
        { slot: 'AFTER_DINNER', glucoseLevel: 150 },
        { slot: 'AFTER_BREAKFAST', glucoseLevel: 130 },
        { slot: 'MORNING', glucoseLevel: 95 },
        { slot: 'AFTER_LUNCH', glucoseLevel: 140 },
      ];

      for (const item of scrambled) {
        const res = await request(app)
          .post('/api/readings')
          .set('Authorization', `Bearer ${tokenA}`)
          .send({ date: today, ...item });
        expect(res.status).toBe(201);
      }

      const listRes = await request(app)
        .get('/api/readings')
        .set('Authorization', `Bearer ${tokenA}`);

      expect(listRes.status).toBe(200);
      expect(listRes.body.readings.map((r) => r.slot)).toEqual([
        'MORNING',
        'AFTER_BREAKFAST',
        'AFTER_LUNCH',
        'AFTER_DINNER',
      ]);
    });

    it('accepts valid leap day 2024-02-29 on create and filter', async () => {
      const createRes = await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ date: '2024-02-29', slot: 'MORNING', glucoseLevel: 99 });

      expect(createRes.status).toBe(201);
      expect(createRes.body.reading.date).toBe('2024-02-29');

      const filterRes = await request(app)
        .get('/api/readings?date=2024-02-29')
        .set('Authorization', `Bearer ${tokenA}`);

      expect(filterRes.status).toBe(200);
      expect(filterRes.body.readings).toHaveLength(1);
      expect(filterRes.body.readings[0].date).toBe('2024-02-29');
    });

    it('treats today in Asia/Kolkata as valid during the UTC previous-day window', async () => {
      // 2026-11-29T20:00:00Z is 2026-11-29 in UTC, but 2026-11-30 01:30 in Asia/Kolkata
      jest.useFakeTimers({
        doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'],
      });
      try {
        jest.setSystemTime(new Date('2026-11-29T20:00:00.000Z'));
        const freshTokenA = jwt.sign({}, TEST_JWT_SECRET, {
          algorithm: 'HS256',
          subject: USER_A_ID,
          expiresIn: '1h',
        });

        const kolkataTodayRes = await request(app)
          .post('/api/readings')
          .set('Authorization', `Bearer ${freshTokenA}`)
          .send({ date: '2026-11-30', slot: 'MORNING', glucoseLevel: 102 });

        expect(kolkataTodayRes.status).toBe(201);
        expect(kolkataTodayRes.body.reading.date).toBe('2026-11-30');

        const kolkataTomorrowRes = await request(app)
          .post('/api/readings')
          .set('Authorization', `Bearer ${freshTokenA}`)
          .send({ date: '2026-12-01', slot: 'MORNING', glucoseLevel: 102 });

        expect(kolkataTomorrowRes.status).toBe(400);
        expect(kolkataTomorrowRes.body).toEqual({
          success: false,
          error: { message: 'Reading date cannot be in the future.' },
        });
      } finally {
        jest.useRealTimers();
      }
    });

    it('cannot be overridden by userId in request body or query params', async () => {
      const today = todayUtc();

      const createRes = await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          userId: USER_B_ID,
          date: today,
          slot: 'MORNING',
          glucoseLevel: 112,
        });

      expect(createRes.status).toBe(201);
      expect(createRes.body.reading.userId).toBe(USER_A_ID);
      expect(createRes.body.reading.userId).not.toBe(USER_B_ID);

      // Seed a reading for User B
      await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${tokenB}`)
        .send({ date: today, slot: 'AFTER_LUNCH', glucoseLevel: 155 });

      const listAsAWithSpoofQuery = await request(app)
        .get(`/api/readings?userId=${USER_B_ID}`)
        .set('Authorization', `Bearer ${tokenA}`);

      expect(listAsAWithSpoofQuery.status).toBe(200);
      expect(listAsAWithSpoofQuery.body.readings).toHaveLength(1);
      expect(listAsAWithSpoofQuery.body.readings[0].userId).toBe(USER_A_ID);
    });

    it('rejects invalid glucoseLevel values (string, decimal, null, < 40, > 600, missing)', async () => {
      const today = todayUtc();
      const invalidValues = ['120', 120.5, null, 39, 601, -10, true];

      for (const glucoseLevel of invalidValues) {
        const res = await request(app)
          .post('/api/readings')
          .set('Authorization', `Bearer ${tokenA}`)
          .send({ date: today, slot: 'MORNING', glucoseLevel });

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.error.message).toEqual(expect.any(String));
      }

      const missingRes = await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ date: today, slot: 'MORNING' });

      expect(missingRes.status).toBe(400);
    });

    it('rejects invalid calendar dates, malformed formats, and future dates', async () => {
      const tomorrow = offsetDaysUtc(1);
      const invalidDates = [
        '2026-02-30',
        '2025-02-29',
        '2026-04-31',
        '2026/11/29',
        '2026-11-29T10:00:00Z',
        '2026-1-5',
        'not-a-date',
        tomorrow,
        '2099-01-01',
      ];

      for (const date of invalidDates) {
        const res = await request(app)
          .post('/api/readings')
          .set('Authorization', `Bearer ${tokenA}`)
          .send({ date, slot: 'MORNING', glucoseLevel: 105 });

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
      }
    });

    it('rejects invalid reading slots with 400', async () => {
      const today = todayUtc();
      const invalidSlots = ['BEDTIME', 'morning', 'FASTING', '', null, 123];

      for (const slot of invalidSlots) {
        const res = await request(app)
          .post('/api/readings')
          .set('Authorization', `Bearer ${tokenA}`)
          .send({ date: today, slot, glucoseLevel: 105 });

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
      }
    });

    it('returns 409 Conflict for duplicate (userId, date, slot) while allowing other users on same date/slot', async () => {
      const today = todayUtc();

      const first = await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ date: today, slot: 'AFTER_BREAKFAST', glucoseLevel: 132 });
      expect(first.status).toBe(201);

      const dup = await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ date: today, slot: 'AFTER_BREAKFAST', glucoseLevel: 140 });
      expect(dup.status).toBe(409);
      expect(dup.body).toEqual({
        success: false,
        error: { message: 'A reading already exists for this date and slot.' },
      });

      const otherUserSameSlot = await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${tokenB}`)
        .send({ date: today, slot: 'AFTER_BREAKFAST', glucoseLevel: 118 });
      expect(otherUserSameSlot.status).toBe(201);
    });
  });

  describe('Date and month filtering', () => {
    beforeEach(async () => {
      const records = [
        { date: '2026-01-15', slot: 'MORNING', glucoseLevel: 95 },
        { date: '2026-01-31', slot: 'AFTER_DINNER', glucoseLevel: 130 },
        { date: '2026-02-10', slot: 'AFTER_LUNCH', glucoseLevel: 120 },
      ];

      for (const rec of records) {
        await request(app)
          .post('/api/readings')
          .set('Authorization', `Bearer ${tokenA}`)
          .send(rec);
      }
    });

    it('filters by exact date=YYYY-MM-DD', async () => {
      const res = await request(app)
        .get('/api/readings?date=2026-01-31')
        .set('Authorization', `Bearer ${tokenA}`);

      expect(res.status).toBe(200);
      expect(res.body.readings).toHaveLength(1);
      expect(res.body.readings[0].date).toBe('2026-01-31');
      expect(res.body.readings[0].glucoseLevel).toBe(130);
    });

    it('filters by month=YYYY-MM', async () => {
      const res = await request(app)
        .get('/api/readings?month=2026-01')
        .set('Authorization', `Bearer ${tokenA}`);

      expect(res.status).toBe(200);
      expect(res.body.readings).toHaveLength(2);
      expect(res.body.readings.map((r) => r.date)).toEqual(['2026-01-31', '2026-01-15']);
    });

    it('handles December-to-January month boundary accurately (month=2025-12)', async () => {
      await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ date: '2025-12-01', slot: 'MORNING', glucoseLevel: 101 });
      await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ date: '2025-12-31', slot: 'AFTER_DINNER', glucoseLevel: 142 });
      await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ date: '2026-01-01', slot: 'MORNING', glucoseLevel: 108 });

      const decRes = await request(app)
        .get('/api/readings?month=2025-12')
        .set('Authorization', `Bearer ${tokenA}`);

      expect(decRes.status).toBe(200);
      expect(decRes.body.readings.map((r) => r.date)).toEqual(['2025-12-31', '2025-12-01']);

      const janRes = await request(app)
        .get('/api/readings?month=2026-01')
        .set('Authorization', `Bearer ${tokenA}`);

      expect(janRes.status).toBe(200);
      expect(janRes.body.readings.map((r) => r.date)).toEqual([
        '2026-01-31',
        '2026-01-15',
        '2026-01-01',
      ]);
    });

    it('rejects supplying both date and month filters with 400', async () => {
      const res = await request(app)
        .get('/api/readings?date=2026-01-15&month=2026-01')
        .set('Authorization', `Bearer ${tokenA}`);

      expect(res.status).toBe(400);
      expect(res.body).toEqual({
        success: false,
        error: { message: 'Cannot specify both date and month filters.' },
      });
    });

    it('rejects invalid date and month filter formats with 400', async () => {
      const invalidQueries = [
        'date=2026-02-30',
        'date=2026-1-5',
        'date=',
        'month=2026-13',
        'month=2026-00',
        'month=2026-1',
        'month=2026-01-01',
      ];

      for (const q of invalidQueries) {
        const res = await request(app)
          .get(`/api/readings?${q}`)
          .set('Authorization', `Bearer ${tokenA}`);

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
      }
    });
  });

  describe('User isolation and single-item operations (GET/PATCH/DELETE /:id)', () => {
    let readingB;

    beforeEach(async () => {
      const resB = await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${tokenB}`)
        .send({ date: '2026-03-10', slot: 'MORNING', glucoseLevel: 115 });
      readingB = resB.body.reading;
    });

    it('prevents User A from retrieving, updating, or deleting User B reading (returns 404)', async () => {
      const getRes = await request(app)
        .get(`/api/readings/${readingB.id}`)
        .set('Authorization', `Bearer ${tokenA}`);
      expect(getRes.status).toBe(404);

      const patchRes = await request(app)
        .patch(`/api/readings/${readingB.id}`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ glucoseLevel: 200 });
      expect(patchRes.status).toBe(404);

      const delRes = await request(app)
        .delete(`/api/readings/${readingB.id}`)
        .set('Authorization', `Bearer ${tokenA}`);
      expect(delRes.status).toBe(404);

      // Verify User B's reading is completely untouched
      const checkB = await request(app)
        .get(`/api/readings/${readingB.id}`)
        .set('Authorization', `Bearer ${tokenB}`);
      expect(checkB.status).toBe(200);
      expect(checkB.body.reading.glucoseLevel).toBe(115);
    });

    it('allows partial PATCH update preserving unsupplied fields', async () => {
      const res = await request(app)
        .patch(`/api/readings/${readingB.id}`)
        .set('Authorization', `Bearer ${tokenB}`)
        .send({ glucoseLevel: 142 });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.reading).toEqual(
        expect.objectContaining({
          id: readingB.id,
          userId: USER_B_ID,
          date: '2026-03-10',
          slot: 'MORNING',
          glucoseLevel: 142,
        })
      );
    });

    it('rejects empty PATCH body and unknown/disallowed fields with 400', async () => {
      const emptyRes = await request(app)
        .patch(`/api/readings/${readingB.id}`)
        .set('Authorization', `Bearer ${tokenB}`)
        .send({});
      expect(emptyRes.status).toBe(400);

      const unknownFieldRes = await request(app)
        .patch(`/api/readings/${readingB.id}`)
        .set('Authorization', `Bearer ${tokenB}`)
        .send({ glucoseLevel: 130, extraField: 'nope' });
      expect(unknownFieldRes.status).toBe(400);

      const userIdOverrideRes = await request(app)
        .patch(`/api/readings/${readingB.id}`)
        .set('Authorization', `Bearer ${tokenB}`)
        .send({ userId: USER_A_ID });
      expect(userIdOverrideRes.status).toBe(400);
    });

    it('rejects invalid glucose values, invalid/future dates, and invalid slots on PATCH', async () => {
      const tomorrow = offsetDaysUtc(1);
      const invalidPayloads = [
        { glucoseLevel: '120' },
        { glucoseLevel: 120.5 },
        { glucoseLevel: null },
        { glucoseLevel: 39 },
        { glucoseLevel: 601 },
        { date: '2026-02-30' },
        { date: '2026/03/10' },
        { date: null },
        { date: tomorrow },
        { date: '2099-01-01' },
        { slot: 'BEDTIME' },
        { slot: 'morning' },
        { slot: null },
      ];

      for (const payload of invalidPayloads) {
        const res = await request(app)
          .patch(`/api/readings/${readingB.id}`)
          .set('Authorization', `Bearer ${tokenB}`)
          .send(payload);

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
      }

      const checkIntact = await request(app)
        .get(`/api/readings/${readingB.id}`)
        .set('Authorization', `Bearer ${tokenB}`);
      expect(checkIntact.status).toBe(200);
      expect(checkIntact.body.reading.glucoseLevel).toBe(115);
      expect(checkIntact.body.reading.date).toBe('2026-03-10');
      expect(checkIntact.body.reading.slot).toBe('MORNING');
    });

    it('returns 409 when PATCH update causes a duplicate (userId, date, slot)', async () => {
      await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${tokenB}`)
        .send({ date: '2026-03-10', slot: 'AFTER_DINNER', glucoseLevel: 160 });

      const conflictRes = await request(app)
        .patch(`/api/readings/${readingB.id}`)
        .set('Authorization', `Bearer ${tokenB}`)
        .send({ slot: 'AFTER_DINNER' });

      expect(conflictRes.status).toBe(409);
      expect(conflictRes.body).toEqual({
        success: false,
        error: { message: 'A reading already exists for this date and slot.' },
      });
    });

    it('deletes reading with 204 No Content and returns 404 thereafter', async () => {
      const delRes = await request(app)
        .delete(`/api/readings/${readingB.id}`)
        .set('Authorization', `Bearer ${tokenB}`);

      expect(delRes.status).toBe(204);
      expect(delRes.text).toBe('');

      const afterRes = await request(app)
        .get(`/api/readings/${readingB.id}`)
        .set('Authorization', `Bearer ${tokenB}`);
      expect(afterRes.status).toBe(404);
    });

    it('returns 404 when Prisma throws P2023 on malformed UUID path param across GET, PATCH, and DELETE', async () => {
      prisma.reading.findUnique.mockRejectedValueOnce(
        Object.assign(new Error('Invalid UUID'), { code: 'P2023' })
      );
      const getRes = await request(app)
        .get('/api/readings/not-a-valid-uuid')
        .set('Authorization', `Bearer ${tokenB}`);
      expect(getRes.status).toBe(404);
      expect(getRes.body).toEqual({
        success: false,
        error: { message: 'Reading not found.' },
      });

      prisma.reading.update.mockRejectedValueOnce(
        Object.assign(new Error('Invalid UUID'), { code: 'P2023' })
      );
      const patchRes = await request(app)
        .patch('/api/readings/not-a-valid-uuid')
        .set('Authorization', `Bearer ${tokenB}`)
        .send({ glucoseLevel: 120 });
      expect(patchRes.status).toBe(404);
      expect(patchRes.body).toEqual({
        success: false,
        error: { message: 'Reading not found.' },
      });

      prisma.reading.delete.mockRejectedValueOnce(
        Object.assign(new Error('Invalid UUID'), { code: 'P2023' })
      );
      const delRes = await request(app)
        .delete('/api/readings/not-a-valid-uuid')
        .set('Authorization', `Bearer ${tokenB}`);
      expect(delRes.status).toBe(404);
      expect(delRes.body).toEqual({
        success: false,
        error: { message: 'Reading not found.' },
      });
    });

    it('returns 404 when Prisma throws P2003 (deleted user) on POST /api/readings', async () => {
      prisma.reading.create.mockRejectedValueOnce(
        Object.assign(new Error('Foreign key constraint failed'), { code: 'P2003' })
      );

      const res = await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${tokenB}`)
        .send({ date: todayUtc(), slot: 'MORNING', glucoseLevel: 105 });

      expect(res.status).toBe(404);
      expect(res.body).toEqual({
        success: false,
        error: { message: 'User account not found.' },
      });
    });
  });
});
