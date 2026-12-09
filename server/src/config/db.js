const mongoose = require('mongoose')
const env = require('./env')

/**
 * Connects to MongoDB. Resolves once the initial connection is established,
 * and rejects if the server cannot be reached. The HTTP server stays available
 * for public dining lookups while /api/health reports degraded database health.
 */
async function connectDB() {
  mongoose.connection.on('connected', () => {
    console.log(`MongoDB connected successfully (db: ${mongoose.connection.name})`)
  })
  mongoose.connection.on('error', (err) => {
    console.error('MongoDB connection error:', err.message)
  })
  mongoose.connection.on('disconnected', () => {
    console.warn('MongoDB disconnected')
  })

  await mongoose.connect(env.MONGO_URI, {
    serverSelectionTimeoutMS: 10000,
  })

  return mongoose.connection
}

async function disconnectDB() {
  await mongoose.connection.close()
}

module.exports = { connectDB, disconnectDB }
