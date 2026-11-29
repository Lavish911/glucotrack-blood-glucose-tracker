const dotenv = require('dotenv');
const path = require('path');

// Load .env from server root (server/.env) when present
dotenv.config({ path: path.resolve(__dirname, '../../.env'), quiet: true });

function parsePort(rawPort) {
  if (rawPort === undefined || rawPort === '') {
    return 5000;
  }

  const parsed = Number(rawPort);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 65535) {
    throw new Error('Configuration error: PORT must be an integer between 1 and 65535.');
  }

  return parsed;
}

function parseClientUrl(rawUrl) {
  const value = typeof rawUrl === 'string' && rawUrl.trim() ? rawUrl.trim() : 'http://localhost:5173';

  try {
    const parsed = new URL(value);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new Error('Unsupported protocol');
    }
    return value;
  } catch {
    throw new Error('Configuration error: CLIENT_URL must be a valid http or https URL.');
  }
}

function parseTimezone(rawTz) {
  if (rawTz === undefined || rawTz === '') {
    return 'Asia/Kolkata';
  }

  const value = typeof rawTz === 'string' ? rawTz.trim() : '';
  if (!value) {
    throw new Error('Configuration error: APP_TIMEZONE must be a valid IANA timezone.');
  }

  try {
    new Intl.DateTimeFormat('en-CA', { timeZone: value });
    return value;
  } catch {
    throw new Error('Configuration error: APP_TIMEZONE must be a valid IANA timezone.');
  }
}

function validateDatabaseUrl(rawUrl = process.env.DATABASE_URL) {
  const value = typeof rawUrl === 'string' ? rawUrl.trim() : '';

  if (!value) {
    return {
      valid: false,
      error: 'Database configuration error: DATABASE_URL is not configured.',
    };
  }

  try {
    const parsed = new URL(value);
    const isPostgres = parsed.protocol === 'postgresql:' || parsed.protocol === 'postgres:';
    if (!isPostgres || !parsed.hostname) {
      return {
        valid: false,
        error: 'Database configuration error: DATABASE_URL must be a valid PostgreSQL connection string.',
      };
    }
  } catch {
    return {
      valid: false,
      error: 'Database configuration error: DATABASE_URL must be a valid PostgreSQL connection string.',
    };
  }

  return { valid: true };
}

function validateJwtConfig() {
  const secret = typeof process.env.JWT_SECRET === 'string' ? process.env.JWT_SECRET.trim() : '';
  const expiresIn =
    typeof process.env.JWT_EXPIRES_IN === 'string' && process.env.JWT_EXPIRES_IN.trim()
      ? process.env.JWT_EXPIRES_IN.trim()
      : '7d';

  if (!secret) {
    const err = new Error('Configuration error: JWT_SECRET is not configured.');
    err.isConfigError = true;
    throw err;
  }

  if (secret === 'your_jwt_secret_here') {
    const err = new Error('Configuration error: JWT_SECRET must not use the example placeholder.');
    err.isConfigError = true;
    throw err;
  }

  if (!/^(\d+\s*(ms|s|m|h|d|w|y)|\d+)$/i.test(expiresIn)) {
    const err = new Error('Configuration error: JWT_EXPIRES_IN must be a valid duration (e.g. 7d, 24h, 3600).');
    err.isConfigError = true;
    throw err;
  }

  return { secret, expiresIn };
}

const config = {
  port: parsePort(process.env.PORT),
  clientUrl: parseClientUrl(process.env.CLIENT_URL),
  appTimezone: parseTimezone(process.env.APP_TIMEZONE),
  get databaseUrl() {
    return typeof process.env.DATABASE_URL === 'string' ? process.env.DATABASE_URL.trim() : '';
  },
  get jwtSecret() {
    return typeof process.env.JWT_SECRET === 'string' ? process.env.JWT_SECRET.trim() : '';
  },
  get jwtExpiresIn() {
    return typeof process.env.JWT_EXPIRES_IN === 'string' && process.env.JWT_EXPIRES_IN.trim()
      ? process.env.JWT_EXPIRES_IN.trim()
      : '7d';
  },
  nodeEnv: process.env.NODE_ENV || 'development',
  validateDatabaseUrl,
  validateJwtConfig,
};

module.exports = config;
