const express = require('express')
const { rateLimit } = require('express-rate-limit')
const { createRequireAuth } = require('../middleware/auth')
const { requireTrustedWrite } = require('../middleware/requireTrustedWrite')
const { logUnhandledError } = require('../middleware/errorHandler')
const { createPlanningService } = require('../services/planningService')
const { createPlanCache, planCacheKey } = require('../services/planCache')

function createPlanningRouter({
  service = createPlanningService(),
  authorize = createRequireAuth(),
  limit = 12,
  burstLimit = 60,
  cache = createPlanCache(),
  now = () => new Date(),
} = {}) {
  const router = express.Router()
  // A generous first limit protects parsing and account checks. Repeats answered
  // from the plan cache stop there; only real planning work reaches `limiter`
  //, so students sharing a campus IP do not block each other.
  const burstLimiter = rateLimit({
    windowMs: 60000,
    limit: burstLimit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { message: 'Please wait a minute before creating another plan.' },
  })
  const limiter = rateLimit({
    windowMs: 60000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { message: 'Please wait a minute before creating another plan.' },
  })
  const accountLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 30,
    keyGenerator: (req) => req.user.id,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: {
      message: 'Your AI planning limit has been reached. Turn off AI to create a menu-based plan.',
    },
  })
  router.use((req, res, next) => {
    res.set('Cache-Control', 'no-store')
    next()
  })
  // Lets the app show or hide the AI choice: AI is off wherever no API key is set.
  router.get('/status', (req, res) => res.json({ ai: Boolean(service.aiEnabled) }))
  router.post(
    '/generate',
    burstLimiter,
    requireTrustedWrite(),
    express.json({ limit: '96kb' }),
    (req, res, next) => {
      if (req.body?.useAI !== undefined && typeof req.body.useAI !== 'boolean') {
        return res.status(400).json({ message: 'Choose whether to use AI for this plan.' })
      }
      if (req.body?.useAI && service.aiEnabled) return authorize(req, res, next)
      next()
    },
    (req, res, next) => {
      req.planCacheKey = planCacheKey(req.body, { aiUserId: req.user?.id ?? null, now: now() })
      const cached = cache.get(req.planCacheKey)
      if (cached) return res.json({ plan: cached })
      next()
    },
    limiter,
    (req, res, next) => (req.user ? accountLimiter(req, res, next) : next()),
    async (req, res) => {
      const controller = new AbortController()
      const abort = () => controller.abort()
      res.once('close', abort)
      try {
        const plan = await service.generate(req.body, {
          allowAI: Boolean(req.user),
          signal: controller.signal,
        })
        // An AI request that fell back to the menu-only planner is not cached, so
        // the next request tries AI again.
        if (!req.user || plan?.mode === 'claude') cache.set(req.planCacheKey, plan)
        if (!res.destroyed) res.json({ plan })
      } finally {
        res.off('close', abort)
      }
    },
  )
  // No provider/configuration details or stacks are returned, even in development.
  // eslint-disable-next-line no-unused-vars
  router.use((error, req, res, next) => {
    const status = [400, 401, 413, 415, 429, 502, 503, 504].includes(error.statusCode)
      ? error.statusCode
      : 500
    if (status === 500) logUnhandledError(error, req)
    // 415 gets fixed text: body-parser's own message quotes the charset the client sent.
    const message =
      status === 413
        ? 'The planning request is too large. Reduce today’s entries or schedule.'
        : status === 415
          ? 'Unsupported content type.'
          : status === 500
            ? 'Your plan could not be created. Please try again.'
            : status === 400 && error.type === 'entity.parse.failed'
              ? 'The planning request is invalid.'
              : error.message
    res.status(status).json({ message })
  })
  return router
}
module.exports = { createPlanningRouter }
