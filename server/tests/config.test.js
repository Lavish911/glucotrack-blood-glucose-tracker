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
    delete process.env.DATABASE_URL;

    const config = require('../src/config');

    expect(config.port).toBe(5000);
    expect(config.clientUrl).toBe('http://localhost:5173');
    expect(config.validateDatabaseUrl().valid).toBe(false);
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

    process.env.DATABASE_URL = 'postgresql://sweety_user:pass@localhost:5432/sweety_db?schema=public';
    expect(config.validateDatabaseUrl()).toEqual({ valid: true });

    process.env.DATABASE_URL = 'postgres://postgres:pass@localhost:5432/sweety_db';
    expect(config.validateDatabaseUrl()).toEqual({ valid: true });
  });
});
