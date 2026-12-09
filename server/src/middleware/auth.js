const { createHash } = require('node:crypto')
const authStore = require('../services/authStore')

const SESSION_COOKIE = 'cnp_session'

/**
 * The session token from the request's cookies, or null. Two or more
 * `cnp_session` cookies count as none (AGENT_NOTES issue 66): a cookie planted
 * from another host or path could otherwise come first and sign the browser in
 * to someone else's account, or decide which session a request uses.
 */
function sessionToken(req) {
  const values = cookieValues(req)
  return values.length === 1 && isToken(values[0]) ? values[0] : null
}

/**
 * Every well-formed session token the request carries. Sign-in and sign-out
 * revoke all of them: holding a token is enough to end that session.
 */
function sessionTokens(req) {
  return [...new Set(cookieValues(req).filter(isToken))]
}

function cookieValues(req) {
  return (req.headers.cookie ?? '')
    .split(';')
    .map((part) => part.trim())
    .filter((part) => part.startsWith(`${SESSION_COOKIE}=`))
    .map((part) => part.slice(SESSION_COOKIE.length + 1))
}

const isToken = (value) => /^[A-Za-z0-9_-]{43}$/.test(value)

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

module.exports = {
  SESSION_COOKIE,
  sessionToken,
  sessionTokens,
  tokenHash,
  publicUser,
  createRequireAuth,
}
