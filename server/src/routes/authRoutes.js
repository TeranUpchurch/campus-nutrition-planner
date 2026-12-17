const express = require('express')
const { randomBytes } = require('node:crypto')
const { rateLimit } = require('express-rate-limit')
const env = require('../config/env')
const authStore = require('../services/authStore')
const passwordService = require('../services/passwords')
const {
  SESSION_COOKIE,
  sessionToken,
  sessionTokens,
  tokenHash,
  publicUser,
} = require('../middleware/auth')
const { requireTrustedWrite } = require('../middleware/requireTrustedWrite')
const { cleanName, nameProblem, isPlainEmail } = require('../utils/identity')
const { passwordProblem } = require('../../../shared/passwordStrength.js')

const SESSION_MAX_AGE = 7 * 24 * 60 * 60 * 1000
// Sessions kept per account; signing in again ends the oldest.
const MAX_SESSIONS = 10

function validateCredentials(body, signup) {
  const { name, email, password } = body || {}
  const fields = {}
  const badName = signup && nameProblem(cleanName(name))
  if (badName) fields.name = badName
  if (
    typeof email !== 'string' ||
    email.trim().length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  ) {
    fields.email = 'Enter a valid email address.'
  } else if (signup && !isPlainEmail(email.trim())) {
    fields.email = 'Use an email address with standard letters, numbers and symbols only.'
  }
  if (
    typeof password !== 'string' ||
    password.length > 128 ||
    password.length < (signup ? 12 : 1)
  ) {
    fields.password = signup
      ? 'Use 12 to 128 characters for your password.'
      : 'Enter your password.'
  } else if (signup) {
    // Easy-to-guess passwords are refused (bundled list, no outside service).
    const problem = passwordProblem(password, { email, name })
    if (problem) fields.password = problem
  }
  return fields
}

function normalizeEmail(email) {
  return typeof email === 'string' ? email.trim().toLowerCase() : ''
}

function createAuthRouter({
  store = authStore,
  limit = 20,
  signupLimit = 10,
  emailLimit = 10,
  production = env.NODE_ENV === 'production',
  passwords = passwordService,
  maxSessions = MAX_SESSIONS,
  passwordLimit = 10,
} = {}) {
  const { hashPassword, verifyPassword } = passwords
  const router = express.Router()
  const cookieOptions = { httpOnly: true, secure: production, sameSite: 'lax', path: '/api' }
  const limiterDefaults = { standardHeaders: 'draft-8', legacyHeaders: false }
  // Per client IP (needs `trust proxy`, see app.js). Only failed attempts count, so
  // people who sign in successfully never use up the budget for others on their network.
  const limiter = rateLimit({
    ...limiterDefaults,
    windowMs: 15 * 60 * 1000,
    limit,
    skipSuccessfulRequests: true,
    message: { message: 'Too many attempts. Please wait 15 minutes before trying again.' },
  })
  // Caps how many accounts one IP can create, successful or not.
  const signupLimiter = rateLimit({
    ...limiterDefaults,
    windowMs: 60 * 60 * 1000,
    limit: signupLimit,
    message: { message: 'Too many new accounts from this network. Please try again later.' },
  })
  // Per account: stops slow password guessing spread over many IPs (issue 33).
  const emailLimiter = rateLimit({
    ...limiterDefaults,
    windowMs: 60 * 60 * 1000,
    limit: emailLimit,
    skipSuccessfulRequests: true,
    skip: (req) => !normalizeEmail(req.body?.email),
    keyGenerator: (req) => `email:${normalizeEmail(req.body.email)}`,
    message: {
      message: 'Too many sign-in attempts for this account. Please wait an hour and try again.',
    },
  })

  router.use((req, res, next) => {
    res.set('Cache-Control', 'no-store')
    next()
  })
  router.use(requireTrustedWrite())

  router.use(express.json({ limit: '8kb' }))

  async function startSession(req, res, user) {
    const token = randomBytes(32).toString('base64url')
    await store.createSession({
      tokenHash: tokenHash(token),
      user: user._id,
      expiresAt: new Date(Date.now() + SESSION_MAX_AGE),
    })
    for (const oldToken of sessionTokens(req)) await store.deleteSession(tokenHash(oldToken))
    await store.trimUserSessions(user._id, maxSessions)
    res.cookie(SESSION_COOKIE, token, { ...cookieOptions, maxAge: SESSION_MAX_AGE })
  }

  /** The request's valid session (with `user` and `tokenHash`), or null. */
  async function currentSession(req) {
    const token = sessionToken(req)
    if (!token) return null
    await store.ready()
    return store.findSession(tokenHash(token))
  }

  // Wrong current passwords, per session: slows guessing with a stolen session cookie.
  const passwordLimiter = rateLimit({
    ...limiterDefaults,
    windowMs: 60 * 60 * 1000,
    limit: passwordLimit,
    skipSuccessfulRequests: true,
    keyGenerator: (req) => {
      const token = sessionToken(req)
      return token ? `password:${tokenHash(token)}` : 'password:none'
    },
    message: { message: 'Too many attempts. Please wait an hour and try again.' },
  })

  router.post('/signup', limiter, signupLimiter, async (req, res) => {
    const fields = validateCredentials(req.body, true)
    if (Object.keys(fields).length)
      return res.status(400).json({ message: 'Check the highlighted fields.', fields })
    await store.ready()
    const email = normalizeEmail(req.body.email)
    const passwordHash = await hashPassword(req.body.password)
    let user
    try {
      user = await store.createUser({ name: cleanName(req.body.name), email, passwordHash })
    } catch (err) {
      if (err.code !== 11000) throw err
      return res
        .status(409)
        .json({ message: 'An account with this email already exists. Try signing in.' })
    }
    await startSession(req, res, user)
    res.status(201).json({ user: publicUser(user) })
  })

  router.post('/login', limiter, emailLimiter, async (req, res) => {
    const fields = validateCredentials(req.body, false)
    if (Object.keys(fields).length)
      return res.status(400).json({ message: 'Check the highlighted fields.', fields })
    await store.ready()
    const user = await store.findUserByEmail(normalizeEmail(req.body.email))
    const valid = await verifyPassword(req.body.password, user?.passwordHash)
    if (!user || !valid) return res.status(401).json({ message: 'Email or password is incorrect.' })
    await startSession(req, res, user)
    res.json({ user: publicUser(user) })
  })

  // Always 200 so a guest visit is not logged as a failed request (issue 40).
  // `user` is null for guests and ended sessions. Protected routes still answer 401.
  router.get('/me', async (req, res) => {
    const token = sessionToken(req)
    if (!token) return res.json({ user: null })
    await store.ready()
    const session = await store.findSession(tokenHash(token))
    if (!session) {
      res.clearCookie(SESSION_COOKIE, cookieOptions)
      return res.json({ user: null })
    }
    res.json({ user: publicUser(session.user) })
  })

  router.post('/logout', async (req, res) => {
    const tokens = sessionTokens(req)
    if (tokens.length) {
      await store.ready()
      for (const token of tokens) await store.deleteSession(tokenHash(token))
    }
    res.clearCookie(SESSION_COOKIE, cookieOptions)
    res.status(204).end()
  })

  // "Sign out everywhere": ends every session of the account,
  // including this one.
  router.post('/logout-everywhere', async (req, res) => {
    const session = await currentSession(req)
    if (!session) return res.status(401).json({ message: 'Please sign in to continue.' })
    await store.deleteUserSessions(session.user._id)
    res.clearCookie(SESSION_COOKIE, cookieOptions)
    res.status(204).end()
  })

  // Change password: needs the current password, follows the
  // sign-up rules, and ends the account's other sessions (this one stays).
  router.post('/password', limiter, passwordLimiter, async (req, res) => {
    const session = await currentSession(req)
    if (!session) return res.status(401).json({ message: 'Please sign in to continue.' })
    const { currentPassword, newPassword } = req.body || {}
    const fields = {}
    if (typeof currentPassword !== 'string' || !currentPassword || currentPassword.length > 128)
      fields.currentPassword = 'Enter your current password.'
    if (typeof newPassword !== 'string' || newPassword.length < 12 || newPassword.length > 128) {
      fields.newPassword = 'Use 12 to 128 characters for your new password.'
    } else {
      const problem = passwordProblem(newPassword, {
        email: session.user.email,
        name: session.user.name,
      })
      if (problem) fields.newPassword = problem
      else if (newPassword === currentPassword)
        fields.newPassword = 'Choose a password different from your current one.'
    }
    if (Object.keys(fields).length)
      return res.status(400).json({ message: 'Check the highlighted fields.', fields })
    const user = await store.findUserById(session.user._id)
    if (!user || !(await verifyPassword(currentPassword, user.passwordHash))) {
      return res.status(400).json({
        message: 'Check the highlighted fields.',
        fields: { currentPassword: 'Your current password is not right.' },
      })
    }
    await store.updatePasswordHash(user._id, await hashPassword(newPassword))
    await store.deleteUserSessions(user._id, session.tokenHash)
    res.json({ user: publicUser(user) })
  })

  // Delete my account: self-service, so no inbox is needed for deletion
  // requests. Asks for the password again so an unattended signed-in browser
  // cannot be used to delete someone's account; wrong passwords count against
  // the same limit as changing the password.
  router.post('/delete-account', limiter, passwordLimiter, async (req, res) => {
    const session = await currentSession(req)
    if (!session) return res.status(401).json({ message: 'Please sign in to continue.' })
    const { password } = req.body || {}
    const user =
      typeof password === 'string' && password && password.length <= 128
        ? await store.findUserById(session.user._id)
        : null
    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      return res.status(400).json({
        message: 'Check the highlighted fields.',
        fields: { password: 'Your password is not right.' },
      })
    }
    await store.deleteAccount(user._id)
    res.clearCookie(SESSION_COOKIE, cookieOptions)
    res.status(204).end()
  })

  // Never return database details, password hashes, or stack traces from auth endpoints.
  // eslint-disable-next-line no-unused-vars
  router.use((err, req, res, next) => {
    if (err.code === 'HASH_BUSY') {
      // Too many sign-ins at once (issue 63): ask the browser to retry shortly.
      res.set('Retry-After', '5')
      return res.status(503).json({
        message: 'Many people are signing in right now. Please try again in a few seconds.',
      })
    }
    // 415: a body in a charset or encoding express.json cannot read is the sender's mistake.
    const status = [400, 413, 415, 503].includes(err.statusCode) ? err.statusCode : 500
    if (status === 500)
      console.error(
        JSON.stringify({
          event: 'account-error',
          requestId: req.id,
          name: err.name,
          code: err.code,
        }),
      )
    res.status(status).json({
      message:
        status === 400 || status === 413
          ? 'The request is invalid or too large. Please check your entries.'
          : status === 415
            ? 'Unsupported content type.'
            : status === 503
              ? 'Accounts are temporarily unavailable. Please try again soon.'
              : 'We could not complete that request. Please try again.',
    })
  })
  return router
}

module.exports = { createAuthRouter }
