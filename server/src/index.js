const express = require('express');
const cors = require('cors');
const config = require('./config');
const { verifyDatabaseConnection, disconnectDatabase } = require('./config/database');
const healthRouter = require('./routes/health');
const authRouter = require('./routes/auth');
const readingsRouter = require('./routes/readings');
const reportsRouter = require('./routes/reports');
const errorHandler = require('./middleware/errorHandler');

const app = express();

// --------------- Middleware ---------------
app.use(express.json());
app.use(
  cors({
    origin: config.clientUrl,
    credentials: true,
  })
);

// --------------- Routes ------------------
app.use('/api/health', healthRouter);
app.use('/api/auth', authRouter);
app.use('/api/readings', readingsRouter);
app.use('/api/reports', reportsRouter);

// --------------- Error Handling ----------
app.use(errorHandler);

// --------------- Start & Graceful Shutdown ------------
async function startServer() {
  config.validateJwtConfig();

  const server = app.listen(config.port, async () => {
    console.log(`[Sweety] Server running on http://localhost:${config.port}`);
    console.log(`[Sweety] Environment: ${config.nodeEnv}`);
    console.log('[Sweety] JWT configuration verified');

    const dbStatus = await verifyDatabaseConnection();
    if (dbStatus.ready) {
      console.log('[Sweety] Database connection verified (PostgreSQL ready)');
    } else {
      console.warn(`[Sweety] Warning: Database not ready - ${dbStatus.error}`);
    }
  });

  let isShuttingDown = false;

  const shutdown = (signal) => {
    if (isShuttingDown) {
      return;
    }
    isShuttingDown = true;

    console.log(`[Sweety] Received ${signal}. Shutting down gracefully...`);

    const forceTimer = setTimeout(() => {
      console.error('[Sweety] Forced shutdown after timeout');
      process.exit(1);
    }, 10000);
    forceTimer.unref();

    server.close(async (serverErr) => {
      try {
        await disconnectDatabase();
        console.log('[Sweety] Prisma disconnected.');
        clearTimeout(forceTimer);
        process.exit(serverErr ? 1 : 0);
      } catch (dbErr) {
        console.error('[Sweety] Error disconnecting Prisma:', dbErr.message);
        clearTimeout(forceTimer);
        process.exit(1);
      }
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  return server;
}

if (require.main === module) {
  startServer().catch((err) => {
    console.error(`[Sweety] Startup failed: ${err.message}`);
    process.exit(1);
  });
}

app.startServer = startServer;

module.exports = app; // exported for testing
