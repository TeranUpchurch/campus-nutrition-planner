const { createHash } = require('node:crypto')
const authStore = require('../services/authStore')

const SESSION_COOKIE = 'cnp_session'

function sessionToken(req) {
  const raw = req.headers.cookie
    ?.split(';')
    .find((part) => part.trim().startsWith(`${SESSION_COOKIE}=`))
  const token = raw?.trim().slice(SESSION_COOKIE.length + 1)
  return /^[A-Za-z0-9_-]{43}$/.test(token || '') ? token : null
}

function tokenHash(token) {
  return createHash('sha256').update(token).digest('hex')
}

function publicUser(user) {
  return { id: String(user._id), name: user.name, email: user.email }
}

function createRequireAuth(store = authStore) {
  return async (req, res, next) => {
    const token = sessionToken(req)
    if (!token) return res.status(401).json({ message: 'Please sign in to continue.' })
    await store.ready()
    const session = await store.findSession(tokenHash(token))
    if (!session)
      return res.status(401).json({ message: 'Your session has ended. Please sign in again.' })
    req.user = publicUser(session.user)
    next()
  }
}

module.exports = { SESSION_COOKIE, sessionToken, tokenHash, publicUser, createRequireAuth }
