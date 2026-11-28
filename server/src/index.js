const express = require('express');
const cors = require('cors');
const config = require('./config');
const healthRouter = require('./routes/health');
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

// --------------- Error Handling ----------
app.use(errorHandler);

// --------------- Start Server ------------
if (require.main === module) {
  app.listen(config.port, () => {
    console.log(`[Sweety] Server running on http://localhost:${config.port}`);
    console.log(`[Sweety] Environment: ${config.nodeEnv}`);
  });
}

module.exports = app; // exported for testing

