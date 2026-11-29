const path = require('path');
const { spawnSync } = require('child_process');

jest.mock('../src/config/database', () => ({
  verifyDatabaseConnection: jest.fn().mockResolvedValue({ ready: false, error: 'mocked' }),
  disconnectDatabase: jest.fn().mockResolvedValue(),
}));

describe('Server Startup JWT Validation', () => {
  const originalEnv = { ...process.env };
  const serverEntry = path.resolve(__dirname, '../src/index.js');

  beforeEach(() => {
    jest.resetModules();
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('refuses to listen when JWT_SECRET is missing', async () => {
    delete process.env.JWT_SECRET;
    const app = require('../src/index');
    const listenSpy = jest.spyOn(app, 'listen');

    await expect(app.startServer()).rejects.toThrow(
      'Configuration error: JWT_SECRET is not configured.'
    );
    expect(listenSpy).not.toHaveBeenCalled();

    const child = spawnSync(process.execPath, [serverEntry], {
      env: { ...process.env, PORT: '5099' },
      encoding: 'utf8',
    });
    expect(child.status).toBe(1);
    expect(child.stderr).toContain('[Sweety] Startup failed: Configuration error: JWT_SECRET is not configured.');
  });

  it('refuses to listen when JWT_SECRET is empty or invalid placeholder', async () => {
    for (const invalidSecret of ['   ', 'your_jwt_secret_here']) {
      jest.resetModules();
      process.env = { ...originalEnv, JWT_SECRET: invalidSecret };
      const app = require('../src/index');
      const listenSpy = jest.spyOn(app, 'listen');

      await expect(app.startServer()).rejects.toThrow('Configuration error: JWT_SECRET');
      expect(listenSpy).not.toHaveBeenCalled();

      const child = spawnSync(process.execPath, [serverEntry], {
        env: { ...process.env, PORT: '5099' },
        encoding: 'utf8',
      });
      expect(child.status).toBe(1);
      expect(child.stderr).toContain('[Sweety] Startup failed: Configuration error: JWT_SECRET');
      expect(child.stderr).not.toContain('your_jwt_secret_here');
    }
  });

  it('permits startup when JWT configuration is valid', async () => {
    process.env.JWT_SECRET = 'valid_startup_secret_for_test';
    process.env.JWT_EXPIRES_IN = '7d';

    const app = require('../src/index');
    const mockServer = { close: jest.fn((cb) => cb && cb()) };
    const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const processOnSpy = jest.spyOn(process, 'on').mockImplementation(() => process);
    let listenCallbackPromise;
    const listenSpy = jest.spyOn(app, 'listen').mockImplementation((_port, cb) => {
      if (cb) {
        listenCallbackPromise = cb();
      }
      return mockServer;
    });

    const server = await app.startServer();
    await listenCallbackPromise;

    expect(listenSpy).toHaveBeenCalledTimes(1);
    expect(server).toBe(mockServer);
    expect(processOnSpy).toHaveBeenCalledWith('SIGINT', expect.any(Function));
    expect(processOnSpy).toHaveBeenCalledWith('SIGTERM', expect.any(Function));
    expect(logSpy).toHaveBeenCalledWith('[Sweety] JWT configuration verified');
    expect(warnSpy).toHaveBeenCalled();
  });
});
