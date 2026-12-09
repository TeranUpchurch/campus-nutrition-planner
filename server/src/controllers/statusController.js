const mongoose = require('mongoose')

const DB_STATES = ['disconnected', 'connected', 'connecting', 'disconnecting']

/** GET /api/status — used by the client starter page to prove connectivity. */
function getStatus(req, res) {
  res.json({ message: 'Hello from the Express Backend!' })
}

/**
 * GET /api/health — readiness probe for uptime monitors.
 *
 * Public, so it reports only what a monitor needs. Process uptime and the
 * environment name were removed: they showed anyone when the instance had just
 * restarted and how it was configured (AGENT_NOTES issue 16).
 */
function getHealth(req, res) {
  const database = DB_STATES[mongoose.connection.readyState] || 'unknown'
  res.set('Cache-Control', 'no-store').json({
    status: database === 'connected' ? 'ok' : 'degraded',
    database,
  })
}

module.exports = { getStatus, getHealth }
