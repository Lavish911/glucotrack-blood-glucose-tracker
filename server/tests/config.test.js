describe('Environment Configuration Validation', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    jest.resetModules();
    process.env = { ...originalEnv };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('uses expected defaults when optional env vars are omitted', () => {
    delete process.env.PORT;
    delete process.env.CLIENT_URL;
    delete process.env.APP_TIMEZONE;
    delete process.env.DATABASE_URL;
    delete process.env.JWT_EXPIRES_IN;

    const config = require('../src/config');

    expect(config.port).toBe(5000);
    expect(config.clientUrl).toBe('http://localhost:5173');
    expect(config.appTimezone).toBe('Asia/Kolkata');
    expect(config.jwtExpiresIn).toBe('7d');
    expect(config.validateDatabaseUrl().valid).toBe(false);
  });

  it('validates APP_TIMEZONE IANA identifiers', () => {
    process.env.APP_TIMEZONE = 'UTC';
    expect(require('../src/config').appTimezone).toBe('UTC');

    jest.resetModules();
    process.env.APP_TIMEZONE = 'Invalid/Timezone';
    expect(() => require('../src/config')).toThrow(
      'Configuration error: APP_TIMEZONE must be a valid IANA timezone.'
    );

    jest.resetModules();
    process.env.APP_TIMEZONE = '   ';
    expect(() => require('../src/config')).toThrow(
      'Configuration error: APP_TIMEZONE must be a valid IANA timezone.'
    );
  });

  it('throws a clear error if PORT is invalid', () => {
    process.env.PORT = 'not-a-port';

    expect(() => require('../src/config')).toThrow(
      'Configuration error: PORT must be an integer between 1 and 65535.'
    );
  });

  it('throws a clear error if CLIENT_URL is not a valid http/https URL', () => {
    process.env.CLIENT_URL = 'ftp://invalid-client';

    expect(() => require('../src/config')).toThrow(
      'Configuration error: CLIENT_URL must be a valid http or https URL.'
    );
  });

  it('accepts valid postgresql:// and postgres:// URLs', () => {
    const config = require('../src/config');

    process.env.DATABASE_URL = 'postgresql://sweety_user:pass@127.0.0.1:5432/sweety_db?schema=public';
    expect(config.validateDatabaseUrl()).toEqual({ valid: true });

    process.env.DATABASE_URL = 'postgres://postgres:pass@127.0.0.1:5432/sweety_db';
    expect(config.validateDatabaseUrl()).toEqual({ valid: true });
  });

  it('validates JWT_SECRET and JWT_EXPIRES_IN configuration', () => {
    const config = require('../src/config');

    delete process.env.JWT_SECRET;
    expect(() => config.validateJwtConfig()).toThrow(
      'Configuration error: JWT_SECRET is not configured.'
    );

    process.env.JWT_SECRET = 'test-secret-key';
    process.env.JWT_EXPIRES_IN = 'invalid-duration';
    expect(() => config.validateJwtConfig()).toThrow(
      'Configuration error: JWT_EXPIRES_IN must be a valid duration'
    );

    process.env.JWT_EXPIRES_IN = '24h';
    expect(config.validateJwtConfig()).toEqual({
      secret: 'test-secret-key',
      expiresIn: '24h',
    });

    process.env.JWT_SECRET = 'your_jwt_secret_here';
    expect(() => config.validateJwtConfig()).toThrow(
      'Configuration error: JWT_SECRET must not use the example placeholder.'
    );
  });
});
