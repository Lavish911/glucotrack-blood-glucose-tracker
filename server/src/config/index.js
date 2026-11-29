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

const config = {
  port: parsePort(process.env.PORT),
  clientUrl: parseClientUrl(process.env.CLIENT_URL),
  get databaseUrl() {
    return typeof process.env.DATABASE_URL === 'string' ? process.env.DATABASE_URL.trim() : '';
  },
  nodeEnv: process.env.NODE_ENV || 'development',
  validateDatabaseUrl,
};

module.exports = config;
