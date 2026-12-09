const path = require('path')
const dotenv = require('dotenv')

// Load server/.env regardless of the cwd the process was started from.
dotenv.config({ path: path.resolve(__dirname, '../../.env') })

function boundedNumber(value, fallback, min, max) {
  const number = Number(value)
  return Number.isInteger(number) && number >= min && number <= max ? number : fallback
}

const NODE_ENV = process.env.NODE_ENV || 'development'

const env = {
  NODE_ENV,
  // Number of reverse proxies in front of Express. Never `true`: that lets clients
  // spoof X-Forwarded-For and dodge rate limits (AGENT_NOTES issue 65).
  // Render adds one hop in production; local development has none.
  TRUST_PROXY: boundedNumber(process.env.TRUST_PROXY, NODE_ENV === 'production' ? 1 : 0, 0, 5),
  PORT: Number(process.env.PORT) || 5000,
  MONGO_URI: process.env.MONGO_URI || '',
  ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY || '',
  AI_MODEL: process.env.AI_MODEL || 'claude-sonnet-5-5',
  AI_TIMEOUT_MS: boundedNumber(process.env.AI_TIMEOUT_MS, 4500, 250, 7000),
  // Plan generation time budgets (AGENT_NOTES issue 17). Keep the total well under the
  // Netlify proxy timeout (about 26 s) so the browser gets a useful answer, not a gateway error.
  PLAN_MENU_TIMEOUT_MS: boundedNumber(process.env.PLAN_MENU_TIMEOUT_MS, 6500, 1000, 20000),
  PLAN_TOTAL_BUDGET_MS: boundedNumber(process.env.PLAN_TOTAL_BUDGET_MS, 9000, 1000, 25000),
  // Where AI requests go. Only tests change it (to a local stand-in, e2e/support);
  // production always uses Anthropic, so a stray setting can never send the key elsewhere.
  AI_BASE_URL:
    NODE_ENV === 'production'
      ? 'https://api.anthropic.com'
      : process.env.AI_BASE_URL || 'https://api.anthropic.com',
  AI_DAILY_REQUEST_LIMIT: boundedNumber(process.env.AI_DAILY_REQUEST_LIMIT, 100, 0, 10000),
  // Text-only AI food logging (plan task M14): its own model and daily cap, chosen
  // by the owner. 0 turns the feature off.
  AI_LOG_MODEL: process.env.AI_LOG_MODEL || 'claude-haiku-5-5',
  AI_LOG_DAILY_LIMIT: boundedNumber(process.env.AI_LOG_DAILY_LIMIT, 100, 0, 10000),
  AI_LOG_TIMEOUT_MS: boundedNumber(process.env.AI_LOG_TIMEOUT_MS, 12000, 1000, 20000),
  CLIENT_ORIGIN: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  // Device sync (plan tasks D2-D4). Off unless set to "true": the owner turns it
  // on once the Privacy page describes it.
  SYNC_ENABLED: process.env.SYNC_ENABLED === 'true',
}

module.exports = env
