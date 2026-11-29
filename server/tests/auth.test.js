const request = require('supertest');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const mockUsersStore = new Map();

jest.mock('../src/config/prisma', () => ({
  $connect: jest.fn(),
  $queryRaw: jest.fn(),
  $disconnect: jest.fn(),
  user: {
    findUnique: jest.fn(async ({ where, select }) => {
      let found = null;
      if (where.email) {
        found = mockUsersStore.get(where.email) || null;
      } else if (where.id) {
        for (const u of mockUsersStore.values()) {
          if (u.id === where.id) {
            found = u;
            break;
          }
        }
      }
      if (!found) {
        return null;
      }
      if (!select) {
        return { ...found };
      }
      const projected = {};
      for (const [key, enabled] of Object.entries(select)) {
        if (enabled) {
          projected[key] = found[key];
        }
      }
      return projected;
    }),
    create: jest.fn(async ({ data, select }) => {
      if (mockUsersStore.has(data.email)) {
        const err = new Error('Unique constraint failed');
        err.code = 'P2002';
        throw err;
      }
      const now = new Date();
      const created = {
        id: require('crypto').randomUUID(),
        name: data.name,
        email: data.email,
        password: data.password,
        createdAt: now,
        updatedAt: now,
      };
      mockUsersStore.set(created.email, created);
      if (!select) {
        return { ...created };
      }
      const projected = {};
      for (const [key, enabled] of Object.entries(select)) {
        if (enabled) {
          projected[key] = created[key];
        }
      }
      return projected;
    }),
  },
}));

const prisma = require('../src/config/prisma');
const app = require('../src/index');

describe('Authentication API (/api/auth)', () => {
  const originalEnv = { ...process.env };
  const TEST_JWT_SECRET = 'test_sweety_jwt_secret_for_jest_only';

  beforeEach(() => {
    mockUsersStore.clear();
    jest.clearAllMocks();
    process.env.JWT_SECRET = TEST_JWT_SECRET;
    process.env.JWT_EXPIRES_IN = '1h';
    process.env.NODE_ENV = 'development';
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  describe('POST /api/auth/register', () => {
    it('registers a user successfully, hashes password with bcrypt, and omits password hash from response', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: '  Aarav Mehta  ',
        email: '  Aarav.Mehta@Example.COM  ',
        password: 'StrongPassword123',
      });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.message).toBe('User registered successfully');
      expect(res.body.token).toEqual(expect.any(String));
      expect(res.body.user).toEqual(
        expect.objectContaining({
          id: expect.any(String),
          name: 'Aarav Mehta',
          email: 'aarav.mehta@example.com',
        })
      );
      expect(res.body.user.password).toBeUndefined();
      expect(JSON.stringify(res.body)).not.toContain('StrongPassword123');
      expect(JSON.stringify(res.body)).not.toContain('$2');

      const stored = mockUsersStore.get('aarav.mehta@example.com');
      expect(stored).toBeDefined();
      expect(stored.password).not.toBe('StrongPassword123');
      expect(stored.password).toMatch(/^\$2[aby]\$10\$/);
      expect(await bcrypt.compare('StrongPassword123', stored.password)).toBe(true);

      const decoded = jwt.verify(res.body.token, TEST_JWT_SECRET);
      expect(decoded.sub).toBe(stored.id);
      expect(decoded.exp).toBeGreaterThan(decoded.iat);
    });

    it('normalizes email by trimming and lowercasing', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Priya',
        email: '   Priya.Sharma@GMAIL.Com ',
        password: 'Password123!',
      });

      expect(res.status).toBe(201);
      expect(res.body.user.email).toBe('priya.sharma@gmail.com');
      expect(mockUsersStore.has('priya.sharma@gmail.com')).toBe(true);
    });

    it('rejects missing or invalid fields with 400 and no stack trace', async () => {
      const cases = [
        {},
        { name: '   ', email: 'user@example.com', password: 'Password123' },
        { name: 'Alice', email: '', password: 'Password123' },
        { name: 'Alice', email: 'not-an-email', password: 'Password123' },
        { name: 'Alice', email: 'alice@example', password: 'Password123' },
        { name: 123, email: 'alice@example.com', password: 'Password123' },
        { name: 'Alice', email: 'alice@example.com' },
      ];

      for (const payload of cases) {
        const res = await request(app).post('/api/auth/register').send(payload);
        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.error.message).toEqual(expect.any(String));
        expect(res.body.error.stack).toBeUndefined();
      }
    });

    it('rejects passwords shorter than 8 characters', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Short Pass',
        email: 'short@example.com',
        password: '1234567',
      });

      expect(res.status).toBe(400);
      expect(res.body).toEqual({
        success: false,
        error: { message: 'Password must be at least 8 characters long.' },
      });
    });

    it('prevents duplicate email registration across case/whitespace variants with 409', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'First User',
        email: 'dup@example.com',
        password: 'Password123',
      });

      const dupRes = await request(app).post('/api/auth/register').send({
        name: 'Second User',
        email: '  DUP@EXAMPLE.COM  ',
        password: 'OtherPassword123',
      });

      expect(dupRes.status).toBe(409);
      expect(dupRes.body).toEqual({
        success: false,
        error: { message: 'An account with this email already exists.' },
      });
    });

    it('returns 409 if a concurrent create triggers Prisma P2002', async () => {
      prisma.user.findUnique.mockResolvedValueOnce(null);
      prisma.user.create.mockRejectedValueOnce(Object.assign(new Error('Unique error'), { code: 'P2002' }));

      const res = await request(app).post('/api/auth/register').send({
        name: 'Race User',
        email: 'race@example.com',
        password: 'Password123',
      });

      expect(res.status).toBe(409);
      expect(res.body).toEqual({
        success: false,
        error: { message: 'An account with this email already exists.' },
      });
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Maya Patel',
        email: 'maya@example.com',
        password: 'CorrectPassword99',
      });
      jest.clearAllMocks();
    });

    it('logs in with normalized email, returns safe user, and issues a usable JWT', async () => {
      const loginRes = await request(app).post('/api/auth/login').send({
        email: '  MAYA@Example.COM ',
        password: 'CorrectPassword99',
      });

      expect(loginRes.status).toBe(200);
      expect(loginRes.body.success).toBe(true);
      expect(loginRes.body.message).toBe('Login successful');
      expect(loginRes.body.user).toEqual(
        expect.objectContaining({
          id: expect.any(String),
          name: 'Maya Patel',
          email: 'maya@example.com',
        })
      );
      expect(loginRes.body.user.password).toBeUndefined();
      expect(JSON.stringify(loginRes.body)).not.toContain('CorrectPassword99');
      expect(JSON.stringify(loginRes.body)).not.toContain('$2');

      const decoded = jwt.verify(loginRes.body.token, TEST_JWT_SECRET, { algorithms: ['HS256'] });
      const completeToken = jwt.decode(loginRes.body.token, { complete: true });
      expect(completeToken.header.alg).toBe('HS256');
      expect(decoded.sub).toBe(loginRes.body.user.id);
      expect(decoded.exp - decoded.iat).toBe(3600);

      // Verify returned JWT works on GET /api/auth/me
      const meRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${loginRes.body.token}`);

      expect(meRes.status).toBe(200);
      expect(meRes.body.success).toBe(true);
      expect(meRes.body.user.id).toBe(loginRes.body.user.id);
      expect(meRes.body.user.email).toBe('maya@example.com');
    });

    it('returns identical generic 401 message for incorrect password and unknown email', async () => {
      const wrongPassRes = await request(app).post('/api/auth/login').send({
        email: 'maya@example.com',
        password: 'WrongPassword99',
      });

      const unknownEmailRes = await request(app).post('/api/auth/login').send({
        email: 'nobody@example.com',
        password: 'CorrectPassword99',
      });

      expect(wrongPassRes.status).toBe(401);
      expect(unknownEmailRes.status).toBe(401);
      expect(wrongPassRes.body).toEqual({
        success: false,
        error: { message: 'Invalid email or password.' },
      });
      expect(unknownEmailRes.body).toEqual(wrongPassRes.body);
    });

    it('returns 400 when login fields are missing or empty', async () => {
      const cases = [
        {},
        { email: 'maya@example.com' },
        { password: 'CorrectPassword99' },
        { email: '   ', password: 'CorrectPassword99' },
        { email: 'maya@example.com', password: '' },
      ];

      for (const payload of cases) {
        const res = await request(app).post('/api/auth/login').send(payload);
        expect(res.status).toBe(400);
        expect(res.body).toEqual({
          success: false,
          error: { message: 'Email and password are required.' },
        });
      }
    });
  });

  describe('Auth Middleware & GET /api/auth/me', () => {
    let registeredUser;
    let validToken;

    beforeEach(async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Rohan Das',
        email: 'rohan@example.com',
        password: 'RohanPassword123',
      });
      registeredUser = res.body.user;
      validToken = res.body.token;
    });

    it('rejects missing Authorization header with 401', async () => {
      const res = await request(app).get('/api/auth/me');

      expect(res.status).toBe(401);
      expect(res.body).toEqual({
        success: false,
        error: { message: 'Authentication required.' },
      });
    });

    it('rejects malformed Bearer authorization headers with 401', async () => {
      const malformedHeaders = [
        'Bearer',
        'Bearer   ',
        'Basic abc123',
        'Token abc123',
        `Bearer ${validToken} extra`,
        `bearer ${validToken}`,
      ];

      for (const header of malformedHeaders) {
        const res = await request(app).get('/api/auth/me').set('Authorization', header);
        expect(res.status).toBe(401);
        expect(res.body.success).toBe(false);
      }
    });

    it('rejects invalid, tampered, or disallowed-algorithm JWT tokens with 401', async () => {
      const wrongSecretToken = jwt.sign({}, 'wrong_secret', {
        algorithm: 'HS256',
        subject: registeredUser.id,
        expiresIn: '1h',
      });
      const hs512Token = jwt.sign({}, TEST_JWT_SECRET, {
        algorithm: 'HS512',
        subject: registeredUser.id,
        expiresIn: '1h',
      });
      const algNoneToken = jwt.sign({}, null, {
        algorithm: 'none',
        subject: registeredUser.id,
      });

      for (const badToken of ['not.a.jwt', wrongSecretToken, hs512Token, algNoneToken]) {
        const res = await request(app)
          .get('/api/auth/me')
          .set('Authorization', `Bearer ${badToken}`);

        expect(res.status).toBe(401);
        expect(res.body).toEqual({
          success: false,
          error: { message: 'Invalid authentication token.' },
        });
      }
    });

    it('rejects expired JWT tokens with 401', async () => {
      const expiredToken = jwt.sign({}, TEST_JWT_SECRET, {
        subject: registeredUser.id,
        expiresIn: -10,
      });

      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${expiredToken}`);

      expect(res.status).toBe(401);
      expect(res.body).toEqual({
        success: false,
        error: { message: 'Authentication token has expired.' },
      });
    });

    it('returns the authenticated user profile and ignores spoofed userId query/body params', async () => {
      const otherUserRes = await request(app).post('/api/auth/register').send({
        name: 'Other User',
        email: 'other@example.com',
        password: 'OtherPassword123',
      });
      const otherUserId = otherUserRes.body.user.id;

      const res = await request(app)
        .get(`/api/auth/me?userId=${otherUserId}`)
        .set('Authorization', `Bearer ${validToken}`)
        .send({ userId: otherUserId });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.user).toEqual(
        expect.objectContaining({
          id: registeredUser.id,
          name: 'Rohan Das',
          email: 'rohan@example.com',
        })
      );
      expect(res.body.user.id).not.toBe(otherUserId);
      expect(res.body.user.password).toBeUndefined();
    });

    it('returns 404 when valid token references a deleted/nonexistent user', async () => {
      mockUsersStore.delete('rohan@example.com');

      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${validToken}`);

      expect(res.status).toBe(404);
      expect(res.body).toEqual({
        success: false,
        error: { message: 'User not found.' },
      });
    });

    it('returns 400 without stack trace for malformed JSON bodies', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .set('Content-Type', 'application/json')
        .send('{invalid-json');

      expect(res.status).toBe(400);
      expect(res.body).toEqual({
        success: false,
        error: { message: 'Invalid JSON request body.' },
      });
    });

    it('returns safe 500 error without exposing secrets or stack traces if JWT_SECRET is missing', async () => {
      delete process.env.JWT_SECRET;
      const errSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

      try {
        const res = await request(app)
          .get('/api/auth/me')
          .set('Authorization', `Bearer ${validToken}`);

        expect(res.status).toBe(500);
        expect(res.body).toEqual({
          success: false,
          error: { message: 'Internal Server Error' },
        });
        expect(res.body.error.stack).toBeUndefined();
        expect(JSON.stringify(res.body)).not.toContain('JWT_SECRET');
      } finally {
        errSpy.mockRestore();
      }
    });
  });
});
