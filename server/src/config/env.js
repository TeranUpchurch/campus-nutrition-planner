const path = require('path')
const dotenv = require('dotenv')

// Load server/.env regardless of the cwd the process was started from.
dotenv.config({ path: path.resolve(__dirname, '../../.env') })

function boundedNumber(value, fallback, min, max) {
  const number = Number(value)
  return Number.isInteger(number) && number >= min && number <= max ? number : fallback
}

const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: Number(process.env.PORT) || 5000,
  MONGO_URI: process.env.MONGO_URI || '',
  ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY || '',
  AI_MODEL: process.env.AI_MODEL || 'claude-sonnet-5-5',
  AI_TIMEOUT_MS: boundedNumber(process.env.AI_TIMEOUT_MS, 4500, 250, 7000),
  AI_DAILY_REQUEST_LIMIT: boundedNumber(process.env.AI_DAILY_REQUEST_LIMIT, 100, 0, 10000),
  CLIENT_ORIGIN: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
}

module.exports = env
