const express = require('express')
const { rateLimit } = require('express-rate-limit')
const env = require('../config/env')
const { createRequireAuth } = require('../middleware/auth')
const { createPlanningService } = require('../services/planningService')

function createPlanningRouter({
  service = createPlanningService(),
  authorize = createRequireAuth(),
  limit = 12,
} = {}) {
  const router = express.Router()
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
  router.post(
    '/generate',
    limiter,
    (req, res, next) => {
      if (
        !req.is('application/json') ||
        req.get('X-CNP-Request') !== '1' ||
        (req.get('Origin') && req.get('Origin') !== env.CLIENT_ORIGIN)
      ) {
        return res
          .status(403)
          .json({ message: 'This request could not be verified. Refresh and try again.' })
      }
      next()
    },
    express.json({ limit: '96kb' }),
    (req, res, next) => {
      if (req.body?.useAI !== undefined && typeof req.body.useAI !== 'boolean') {
        return res.status(400).json({ message: 'Choose whether to use AI for this plan.' })
      }
      if (req.body?.useAI && service.aiEnabled) {
        return authorize(req, res, () => accountLimiter(req, res, next))
      }
      next()
    },
    async (req, res) => {
      const controller = new AbortController()
      const abort = () => controller.abort()
      res.once('close', abort)
      try {
        const plan = await service.generate(req.body, {
          allowAI: Boolean(req.user),
          signal: controller.signal,
        })
        if (!res.destroyed) res.json({ plan })
      } finally {
        res.off('close', abort)
      }
    },
  )
  // No provider/configuration details or stacks are returned, even in development.
  // eslint-disable-next-line no-unused-vars
  router.use((error, req, res, next) => {
    const status = [400, 401, 413, 429, 502, 503, 504].includes(error.statusCode)
      ? error.statusCode
      : 500
    const message =
      status === 413
        ? 'The planning request is too large. Reduce today’s entries or schedule.'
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
