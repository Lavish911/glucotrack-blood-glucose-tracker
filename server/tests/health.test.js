const request = require('supertest');

jest.mock('../src/config/prisma', () => ({
  $connect: jest.fn(),
  $queryRaw: jest.fn(),
  $disconnect: jest.fn(),
}));

const prisma = require('../src/config/prisma');
const app = require('../src/index');
const { disconnectDatabase } = require('../src/config/database');

describe('Health & Readiness Endpoints', () => {
  const originalDatabaseUrl = process.env.DATABASE_URL;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.DATABASE_URL = 'postgresql://sweety_user:test_secret_123@localhost:5432/sweety_db?schema=public';
  });

  afterAll(() => {
    if (originalDatabaseUrl === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = originalDatabaseUrl;
    }
  });

  describe('GET /api/health', () => {
    it('returns 200 and liveness status', async () => {
      delete process.env.DATABASE_URL;

      const res = await request(app).get('/api/health');

      expect(res.status).toBe(200);
      expect(res.body).toEqual(
        expect.objectContaining({
          success: true,
          status: 'ok',
          message: 'Sweety API is running',
        })
      );
      expect(new Date(res.body.timestamp).toISOString()).toBe(res.body.timestamp);
    });
  });

  describe('GET /api/health/ready', () => {
    it('returns 200 when DATABASE_URL is configured and PostgreSQL responds', async () => {
      prisma.$connect.mockResolvedValueOnce();
      prisma.$queryRaw.mockResolvedValueOnce([{ '?column?': 1 }]);

      const res = await request(app).get('/api/health/ready');

      expect(prisma.$connect).toHaveBeenCalledTimes(1);
      expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
      expect(res.status).toBe(200);
      expect(res.body).toEqual(
        expect.objectContaining({
          success: true,
          status: 'ready',
          message: 'Sweety API and database are ready',
          database: { connected: true },
        })
      );
      expect(new Date(res.body.timestamp).toISOString()).toBe(res.body.timestamp);
    });

    it('returns 503 when DATABASE_URL is missing', async () => {
      delete process.env.DATABASE_URL;

      const res = await request(app).get('/api/health/ready');

      expect(prisma.$connect).not.toHaveBeenCalled();
      expect(res.status).toBe(503);
      expect(res.body).toEqual(
        expect.objectContaining({
          success: false,
          status: 'unavailable',
          database: {
            connected: false,
            error: 'Database configuration error: DATABASE_URL is not configured.',
          },
        })
      );
    });

    it('returns 503 and does not leak credentials when DATABASE_URL is invalid', async () => {
      process.env.DATABASE_URL = 'mysql://secretuser:supersecretpw@db.internal:3306/sweety_db';

      const res = await request(app).get('/api/health/ready');

      expect(prisma.$connect).not.toHaveBeenCalled();
      expect(res.status).toBe(503);
      expect(res.body.success).toBe(false);
      expect(res.body.database.connected).toBe(false);
      expect(JSON.stringify(res.body)).not.toContain('supersecretpw');
      expect(JSON.stringify(res.body)).not.toContain('secretuser');
    });

    it('returns 503 when Prisma fails to reach PostgreSQL without leaking connection details', async () => {
      prisma.$connect.mockRejectedValueOnce(
        Object.assign(
          new Error("Can't reach database server at `127.0.0.1:5432` for user `sweety_user` password `test_secret_123`"),
          { code: 'P1001' }
        )
      );

      const res = await request(app).get('/api/health/ready');

      expect(res.status).toBe(503);
      expect(res.body).toEqual(
        expect.objectContaining({
          success: false,
          status: 'unavailable',
          database: {
            connected: false,
            error: 'Unable to reach PostgreSQL database server. Ensure PostgreSQL is running and accessible.',
          },
        })
      );
      expect(JSON.stringify(res.body)).not.toContain('test_secret_123');
      expect(JSON.stringify(res.body)).not.toContain('sweety_user');
    });

    it('returns 503 with readable authentication message when DB credentials are rejected', async () => {
      prisma.$connect.mockResolvedValueOnce();
      prisma.$queryRaw.mockRejectedValueOnce(
        Object.assign(
          new Error('Authentication failed against database server for `sweety_user`'),
          { code: 'P1000' }
        )
      );

      const res = await request(app).get('/api/health/ready');

      expect(res.status).toBe(503);
      expect(res.body.success).toBe(false);
      expect(res.body.database).toEqual({
        connected: false,
        error: 'Database authentication failed. Verify the database credentials in DATABASE_URL.',
      });
    });
  });

  describe('Database graceful disconnect', () => {
    it('calls prisma.$disconnect()', async () => {
      prisma.$disconnect.mockResolvedValueOnce();
      await disconnectDatabase();
      expect(prisma.$disconnect).toHaveBeenCalledTimes(1);
    });
  });
});
