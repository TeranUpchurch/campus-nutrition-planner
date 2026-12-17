const app = require('./app')
const env = require('./config/env')
const { connectWithRetry, disconnectDB } = require('./config/db')
const { loadCatalog } = require('./routes/commonFoodRoutes')

async function start() {
  const server = app.listen(env.PORT, () => {
    console.log(`Server is running on port ${env.PORT} [${env.NODE_ENV}]`)
    console.log(`API base:       http://localhost:${env.PORT}/api`)
    console.log(`Allowed origin: ${env.CLIENT_ORIGIN}`)
    // Read the common-food catalog now that requests can be answered (issue 14).
    loadCatalog().catch((err) => console.warn('Common-food catalog failed to load:', err.message))
  })

  let stopping = false
  const shutdown = (signal) => {
    stopping = true
    console.log(`\n${signal} received. Shutting down gracefully...`)
    server.close(async () => {
      await disconnectDB()
      process.exit(0)
    })
  }

  process.on('SIGINT', () => shutdown('SIGINT'))
  process.on('SIGTERM', () => shutdown('SIGTERM'))
  if (env.MONGO_URI) {
    // Retries with backoff until the database answers; public dining endpoints work meanwhile.
    await connectWithRetry({ isStopped: () => stopping })
  } else {
    console.warn(
      'MongoDB is not configured. Public dining endpoints are available; database health is degraded.',
    )
  }
}

start()
