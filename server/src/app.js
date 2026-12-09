const express = require('express')
const cors = require('cors')
const helmet = require('helmet')

const env = require('./config/env')
const statusRoutes = require('./routes/statusRoutes')
const diningRoutes = require('./routes/diningRoutes')
const commonFoodRoutes = require('./routes/commonFoodRoutes')
const { createPlanningRouter } = require('./routes/planningRoutes')
const { createAuthRouter } = require('./routes/authRoutes')
const { createBarcodeRouter } = require('./routes/barcodeRoutes')
const { createFoodEstimateRouter } = require('./routes/foodEstimateRoutes')
const { createSyncRouter } = require('./routes/syncRoutes')
const notFound = require('./middleware/notFound')
const errorHandler = require('./middleware/errorHandler')
const { publicRateLimit } = require('./middleware/publicRateLimit')
const { requestLog } = require('./middleware/requestLog')

const app = express()

// --- Global middleware -----------------------------------------------------
// No wildcard origin: only the configured client may call this API directly
// from a browser. Development requests go through the Vite proxy anyway.
app.disable('x-powered-by')
// Lets req.ip (and so every rate limiter) see the real client behind the hosting proxy.
app.set('trust proxy', env.TRUST_PROXY)
// Request ids and privacy-safe logs of 401/403/413/429/5xx responses (issue 71).
app.use(requestLog())
// Security headers. The Render origin is reachable directly (bypassing Netlify's
// headers), so the API sets its own. It only serves JSON, so nothing may load or frame it.
app.use(
  helmet({
    contentSecurityPolicy: {
      useDefaults: false,
      directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] },
    },
    referrerPolicy: { policy: 'no-referrer' },
  }),
)
app.use(cors({ origin: env.CLIENT_ORIGIN, credentials: true }))
// These routers bring their own body parsers and size limits.
app.use('/api/auth', createAuthRouter())
app.use('/api/plans', createPlanningRouter())
app.use('/api/food-estimate', createFoodEstimateRouter())
app.use('/api/sync', createSyncRouter())
// JSON only: no route accepts HTML form bodies.
app.use(express.json({ limit: '16kb' }))

// --- Routes ----------------------------------------------------------------
// The Render origin is public (AGENT_NOTES issue 68), so the root says only that
// the API is up; it no longer lists endpoints for scanners (plan task S19).
app.get('/', (req, res) => {
  res.json({ message: 'API is running.' })
})

app.use('/api', statusRoutes)
app.use(['/api/dining', '/api/common-foods'], publicRateLimit())
app.use('/api', diningRoutes)
app.use('/api', commonFoodRoutes)
app.use('/api', createBarcodeRouter())

// --- Error handling (must be last) -----------------------------------------
app.use(notFound)
app.use(errorHandler)

module.exports = app
