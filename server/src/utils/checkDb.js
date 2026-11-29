const { verifyDatabaseConnection, disconnectDatabase } = require('../config/database');

async function run() {
  try {
    const result = await verifyDatabaseConnection();
    if (result.ready) {
      console.log('[Sweety] Database connection succeeded (PostgreSQL is ready).');
      process.exitCode = 0;
    } else {
      console.error(`[Sweety] Database connection failed: ${result.error}`);
      process.exitCode = 1;
    }
  } finally {
    await disconnectDatabase();
  }
}

run();
