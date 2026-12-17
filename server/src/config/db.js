const mongoose = require('mongoose')
const env = require('./env')

const FIRST_RETRY_MS = 5000
const MAX_RETRY_MS = 60000

let loggingRegistered = false

/**
 * Logs connection changes. Registered once per process: connectDB can run many times
 * while MongoDB is unreachable, and adding the listeners each time would repeat every log line.
 */
function registerConnectionLogging() {
  if (loggingRegistered) return
  loggingRegistered = true
  mongoose.connection.on('connected', () => {
    console.log(`MongoDB connected successfully (db: ${mongoose.connection.name})`)
  })
  mongoose.connection.on('error', (err) => {
    console.error('MongoDB connection error:', err.message)
  })
  mongoose.connection.on('disconnected', () => {
    console.warn('MongoDB disconnected')
  })
}

/**
 * Connects to MongoDB. Resolves once the initial connection is established,
 * and rejects if the server cannot be reached. The HTTP server stays available
 * for public dining lookups while /api/health reports degraded database health.
 */
async function connectDB() {
  registerConnectionLogging()
  await mongoose.connect(env.MONGO_URI, {
    serverSelectionTimeoutMS: 10000,
  })
  return mongoose.connection
}

/** Wait before retry number `attempt` (0-based): 5 s, doubling, never more than 60 s. */
function retryDelayMs(attempt) {
  return Math.min(FIRST_RETRY_MS * 2 ** attempt, MAX_RETRY_MS)
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Keeps trying to connect until it works. Mongoose reconnects by itself after a lost
 * connection, but never retries a first connection that failed, so a database outage
 * during a deploy would otherwise leave accounts and sync down until the next restart.
 * Resolves with the connection, or null when shutdown began first.
 */
async function connectWithRetry({
  connect = connectDB,
  wait = sleep,
  warn = console.warn,
  isStopped = () => false,
} = {}) {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await connect()
    } catch (err) {
      const delay = retryDelayMs(attempt)
      warn(`MongoDB is unavailable (${err.message}). Retrying in ${delay / 1000} s.`)
      await wait(delay)
      if (isStopped()) return null
    }
  }
}

async function disconnectDB() {
  await mongoose.connection.close()
}

module.exports = { connectDB, connectWithRetry, disconnectDB, retryDelayMs }
