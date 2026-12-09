const { rateLimit } = require('express-rate-limit')

/**
 * Per-client limit for public, unauthenticated read routes (AGENT_NOTES issues
 * 13, 48, 64). Generous enough for normal browsing and debounced search, but
 * stops a script from forcing hundreds of upstream scrapes or CPU-heavy
 * searches. Relies on `trust proxy` (app.js) to see the real client IP.
 */
function publicRateLimit({ limit = 120, windowMs = 60 * 1000 } = {}) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { message: 'Too many requests. Please wait a minute and try again.' },
  })
}

module.exports = { publicRateLimit }
