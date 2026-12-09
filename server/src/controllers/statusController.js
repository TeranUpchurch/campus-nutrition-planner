const mongoose = require('mongoose')

const DB_STATES = ['disconnected', 'connected', 'connecting', 'disconnecting']

/** GET /api/status — used by the client starter page to prove connectivity. */
function getStatus(req, res) {
  res.json({ message: 'Hello from the Express Backend!' })
}

/** GET /api/health — liveness/readiness style probe. */
function getHealth(req, res) {
  const database = DB_STATES[mongoose.connection.readyState] || 'unknown'

  res.json({
    status: database === 'connected' ? 'ok' : 'degraded',
    database,
    uptime: process.uptime(),
    environment: process.env.NODE_ENV || 'development',
    timestamp: new Date().toISOString(),
  })
}

module.exports = { getStatus, getHealth }
