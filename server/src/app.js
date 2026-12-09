const express = require('express')
const cors = require('cors')

const env = require('./config/env')
const statusRoutes = require('./routes/statusRoutes')
const diningRoutes = require('./routes/diningRoutes')
const commonFoodRoutes = require('./routes/commonFoodRoutes')
const { createPlanningRouter } = require('./routes/planningRoutes')
const { createAuthRouter } = require('./routes/authRoutes')
const notFound = require('./middleware/notFound')
const errorHandler = require('./middleware/errorHandler')

const app = express()

// --- Global middleware -----------------------------------------------------
// No wildcard origin: only the configured client may call this API directly
// from a browser. Development requests go through the Vite proxy anyway.
app.disable('x-powered-by')
app.use(cors({ origin: env.CLIENT_ORIGIN, credentials: true }))
app.use('/api/auth', createAuthRouter())
app.use('/api/plans', createPlanningRouter())
app.use(express.json({ limit: '16kb' }))
app.use(express.urlencoded({ extended: true }))

// --- Routes ----------------------------------------------------------------
app.get('/', (req, res) => {
  res.json({
    message: 'API is running smoothly!',
    endpoints: ['/api/status', '/api/health', '/api/dining/schools', '/api/dining/pacific'],
  })
})

app.use('/api', statusRoutes)
app.use('/api', diningRoutes)
app.use('/api', commonFoodRoutes)

// --- Error handling (must be last) -----------------------------------------
app.use(notFound)
app.use(errorHandler)

module.exports = app
