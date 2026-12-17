const express = require('express')
const { rateLimit } = require('express-rate-limit')
const { createRequireAuth } = require('../middleware/auth')
const { requireTrustedWrite } = require('../middleware/requireTrustedWrite')
const { logUnhandledError } = require('../middleware/errorHandler')
const { createFoodEstimator } = require('../services/claudeFoodEstimator')

const TEXT_LIMIT = 300

/**
 * POST /api/food-estimate { text } (this router is mounted there): AI estimates for a described meal (plan task
 * M14). Signed-in students only, as for AI meal plans; limited per address and
 * per account, plus the estimator's own daily cap. Responses are never cached.
 */
function createFoodEstimateRouter({
  estimator = createFoodEstimator(),
  authorize = createRequireAuth(),
  hourlyLimit = 10,
} = {}) {
  const router = express.Router()
  const burstLimiter = rateLimit({
    windowMs: 60000,
    limit: 20,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { message: 'Please wait a minute and try again.' },
  })
  const accountLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: hourlyLimit,
    keyGenerator: (req) => req.user.id,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: {
      message: `You can ask for ${hourlyLimit} AI estimates an hour. You can still enter foods below.`,
    },
  })
  router.use((req, res, next) => {
    res.set('Cache-Control', 'no-store')
    next()
  })
  router.get('/', (req, res) => res.json({ enabled: estimator.enabled }))
  router.post(
    '/',
    burstLimiter,
    requireTrustedWrite(),
    express.json({ limit: '4kb' }),
    (req, res, next) => {
      if (!estimator.enabled)
        return res.status(503).json({ message: 'AI estimates are not available right now.' })
      const text = req.body?.text
      if (typeof text !== 'string' || !text.trim() || text.length > TEXT_LIMIT)
        return res
          .status(400)
          .json({ message: `Describe what you ate in up to ${TEXT_LIMIT} characters.` })
      next()
    },
    (req, res, next) => authorize(req, res, next),
    (req, res, next) => accountLimiter(req, res, next),
    async (req, res) => {
      const controller = new AbortController()
      const abort = () => controller.abort()
      res.once('close', abort)
      try {
        const foods = await estimator.estimate(req.body.text.trim(), { signal: controller.signal })
        if (!res.destroyed) res.json({ foods })
      } catch (error) {
        if (res.destroyed) return
        // Only the estimator's own reason code (AI_...) or the error's type is logged:
        // other messages, such as a JSON.parse failure, quote part of the AI reply.
        const reason = /^AI_[A-Z_]+$/.test(error?.message) ? error.message : error?.name || 'Error'
        console.warn(`Food estimate failed: ${reason}`)
        const busy = error?.message === 'AI_LIMIT'
        res.status(busy ? 429 : 503).json({
          message: busy
            ? 'AI estimates are busy right now. Please try again later, or enter foods below.'
            : 'The AI estimate did not work this time. Please try again, or enter foods below.',
        })
      } finally {
        res.off('close', abort)
      }
    },
  )
  // eslint-disable-next-line no-unused-vars
  router.use((error, req, res, next) => {
    // 415: a charset or encoding express.json cannot read. 503: the account store is
    // not connected yet (authStore.ready), which is temporary, not a server fault.
    const status = [400, 413, 415, 503].includes(error.statusCode) ? error.statusCode : 500
    if (status === 500) logUnhandledError(error, req)
    const messages = {
      415: 'Unsupported content type.',
      500: 'Something went wrong. Please try again.',
      503: 'AI estimates are not available right now.',
    }
    res.status(status).json({ message: messages[status] ?? 'The request is invalid.' })
  })
  return router
}

module.exports = { createFoodEstimateRouter }
