const dotenv = require('dotenv');
const path = require('path');

// Load .env from server root when present
dotenv.config({ path: path.resolve(__dirname, '../../.env'), quiet: true });

const config = {
  port: parseInt(process.env.PORT, 10) || 5000,
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  databaseUrl: process.env.DATABASE_URL,
  nodeEnv: process.env.NODE_ENV || 'development',
};

module.exports = config;

