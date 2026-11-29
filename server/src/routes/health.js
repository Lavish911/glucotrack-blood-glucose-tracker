const express = require('express');
const { verifyDatabaseConnection } = require('../config/database');

const router = express.Router();

/**
 * GET /api/health
 * Liveness check — reports API process status.
 */
router.get('/', (_req, res) => {
  res.status(200).json({
    success: true,
    status: 'ok',
    message: 'Sweety API is running',
    timestamp: new Date().toISOString(),
  });
});

/**
 * GET /api/health/ready
 * Readiness check — verifies PostgreSQL database configuration and connectivity.
 */
router.get('/ready', async (_req, res) => {
  const result = await verifyDatabaseConnection();

  if (!result.ready) {
    return res.status(503).json({
      success: false,
      status: 'unavailable',
      message: 'Sweety API is running, but database is unavailable',
      database: {
        connected: false,
        error: result.error,
      },
      timestamp: new Date().toISOString(),
    });
  }

  return res.status(200).json({
    success: true,
    status: 'ready',
    message: 'Sweety API and database are ready',
    database: {
      connected: true,
    },
    timestamp: new Date().toISOString(),
  });
});

module.exports = router;
