const express = require('express');
const router = express.Router();

/**
 * GET /api/health
 * Returns server health status.
 */
router.get('/', (_req, res) => {
  res.json({
    success: true,
    message: 'Sweety API is running',
    timestamp: new Date().toISOString(),
  });
});

module.exports = router;

