const express = require('express')
const { randomBytes } = require('node:crypto')
const { rateLimit } = require('express-rate-limit')
const env = require('../config/env')
const authStore = require('../services/authStore')
const { hashPassword, verifyPassword } = require('../services/passwords')
const {
  SESSION_COOKIE,
  sessionToken,
  tokenHash,
  publicUser,
  createRequireAuth,
} = require('../middleware/auth')

const SESSION_MAX_AGE = 7 * 24 * 60 * 60 * 1000

function validateCredentials(body, signup) {
  const { name, email, password } = body || {}
  const fields = {}
  if (signup && (typeof name !== 'string' || !name.trim() || name.trim().length > 80)) {
    fields.name = 'Enter your name (up to 80 characters).'
  }
  if (
    typeof email !== 'string' ||
    email.trim().length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  ) {
    fields.email = 'Enter a valid email address.'
  }
  if (
    typeof password !== 'string' ||
    password.length > 128 ||
    password.length < (signup ? 12 : 1)
  ) {
    fields.password = signup
      ? 'Use 12 to 128 characters for your password.'
      : 'Enter your password.'
  }
  return fields
}

function createAuthRouter({
  store = authStore,
  limit = 20,
  production = env.NODE_ENV === 'production',
} = {}) {
  const router = express.Router()
  const cookieOptions = { httpOnly: true, secure: production, sameSite: 'lax', path: '/api' }
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { message: 'Too many attempts. Please wait 15 minutes before trying again.' },
  })

  router.use((req, res, next) => {
    res.set('Cache-Control', 'no-store')
    next()
  })
  // The custom header requires a CORS preflight. Check Origin too, including sibling sites.
  router.use((req, res, next) => {
    if (req.method === 'GET') return next()
    if (
      req.get('X-CNP-Request') !== '1' ||
      !req.is('application/json') ||
      (req.get('Origin') && req.get('Origin') !== env.CLIENT_ORIGIN)
    ) {
      return res
        .status(403)
        .json({ message: 'This request could not be verified. Refresh and try again.' })
    }
    next()
  })

  router.use(express.json({ limit: '8kb' }))

  async function startSession(req, res, user) {
    const token = randomBytes(32).toString('base64url')
    await store.createSession({
      tokenHash: tokenHash(token),
      user: user._id,
      expiresAt: new Date(Date.now() + SESSION_MAX_AGE),
    })
    const oldToken = sessionToken(req)
    if (oldToken) await store.deleteSession(tokenHash(oldToken))
    res.cookie(SESSION_COOKIE, token, { ...cookieOptions, maxAge: SESSION_MAX_AGE })
  }

  router.post('/signup', limiter, async (req, res) => {
    const fields = validateCredentials(req.body, true)
    if (Object.keys(fields).length)
      return res.status(400).json({ message: 'Check the highlighted fields.', fields })
    await store.ready()
    const email = req.body.email.trim().toLowerCase()
    const passwordHash = await hashPassword(req.body.password)
    let user
    try {
      user = await store.createUser({ name: req.body.name.trim(), email, passwordHash })
    } catch (err) {
      if (err.code !== 11000) throw err
      return res
        .status(409)
        .json({ message: 'An account with this email already exists. Try signing in.' })
    }
    await startSession(req, res, user)
    res.status(201).json({ user: publicUser(user) })
  })

  router.post('/login', limiter, async (req, res) => {
    const fields = validateCredentials(req.body, false)
    if (Object.keys(fields).length)
      return res.status(400).json({ message: 'Check the highlighted fields.', fields })
    await store.ready()
    const user = await store.findUserByEmail(req.body.email.trim().toLowerCase())
    const valid = await verifyPassword(req.body.password, user?.passwordHash)
    if (!user || !valid) return res.status(401).json({ message: 'Email or password is incorrect.' })
    await startSession(req, res, user)
    res.json({ user: publicUser(user) })
  })

  router.get('/me', createRequireAuth(store), (req, res) => res.json({ user: req.user }))

  router.post('/logout', async (req, res) => {
    const token = sessionToken(req)
    if (token) {
      await store.ready()
      await store.deleteSession(tokenHash(token))
    }
    res.clearCookie(SESSION_COOKIE, cookieOptions)
    res.status(204).end()
  })

  // Never return database details, password hashes, or stack traces from auth endpoints.
  // eslint-disable-next-line no-unused-vars
  router.use((err, req, res, next) => {
    const status = [400, 413, 503].includes(err.statusCode) ? err.statusCode : 500
    if (status === 500) console.error('Account request failed:', err.name)
    res.status(status).json({
      message:
        status === 400 || status === 413
          ? 'The request is invalid or too large. Please check your entries.'
          : status === 503
            ? 'Accounts are temporarily unavailable. Please try again soon.'
            : 'We could not complete that request. Please try again.',
    })
  })
  return router
}

module.exports = { createAuthRouter }
