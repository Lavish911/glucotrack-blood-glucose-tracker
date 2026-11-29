/**
 * Centralized error-handling middleware.
 * Never exposes stack traces, database details, password hashes, or secrets.
 */
const errorHandler = (err, req, res, _next) => {
  let statusCode = err.statusCode || 500;
  let message = 'Internal Server Error';

  if (err instanceof SyntaxError && err.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Invalid JSON request body.';
  } else if (err && err.code === 'P2002') {
    statusCode = 409;
    message = 'A record with that unique value already exists.';
  } else if (err && err.isOperational && statusCode < 500) {
    message = err.message;
  } else {
    const safeDetail = err?.isConfigError ? err.message : 'Unexpected server error';
    console.error(`[ERROR] ${req.method} ${req.originalUrl} - ${statusCode}: ${safeDetail}`);
  }

  res.status(statusCode).json({
    success: false,
    error: {
      message,
    },
  });
};

module.exports = errorHandler;
