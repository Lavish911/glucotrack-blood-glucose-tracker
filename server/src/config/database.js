const prisma = require('./prisma');
const config = require('./index');

/**
 * Map Prisma / driver connection failures to clear, readable messages
 * without exposing connection strings, host details, or credentials.
 */
function formatDatabaseError(err) {
  const rawMessage = typeof err?.message === 'string' ? err.message : '';
  const code = err?.code;

  if (
    code === 'P1000' ||
    /authentication failed|password authentication failed/i.test(rawMessage)
  ) {
    return 'Database authentication failed. Verify the database credentials in DATABASE_URL.';
  }

  if (code === 'P1001' || /can't reach database server|econnrefused|enotfound/i.test(rawMessage)) {
    return 'Unable to reach PostgreSQL database server. Ensure PostgreSQL is running and accessible.';
  }

  if (code === 'P1002' || /timed out|etimedout/i.test(rawMessage)) {
    return 'PostgreSQL database connection timed out.';
  }

  if (code === 'P1003' || /database .* does not exist/i.test(rawMessage)) {
    return 'Configured PostgreSQL database does not exist.';
  }

  if (/environment variable not found:\s*database_url/i.test(rawMessage)) {
    return 'Database configuration error: DATABASE_URL is not configured.';
  }

  return 'PostgreSQL database connection failed.';
}

/**
 * Verify DATABASE_URL configuration and test live connectivity with PostgreSQL
 * via the shared Prisma singleton.
 */
async function verifyDatabaseConnection() {
  const validation = config.validateDatabaseUrl();
  if (!validation.valid) {
    return {
      ready: false,
      error: validation.error,
    };
  }

  try {
    await prisma.$connect();
    await prisma.$queryRaw`SELECT 1`;
    return { ready: true };
  } catch (err) {
    return {
      ready: false,
      error: formatDatabaseError(err),
    };
  }
}

/**
 * Gracefully disconnect the Prisma singleton.
 */
async function disconnectDatabase() {
  await prisma.$disconnect();
}

module.exports = {
  verifyDatabaseConnection,
  disconnectDatabase,
  formatDatabaseError,
};
