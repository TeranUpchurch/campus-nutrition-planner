const { createHash, randomBytes, randomUUID } = require('node:crypto')

// Statuses worth a log line: sign-in failures, refused writes, oversized bodies,
// rate limiting, and server errors (AGENT_NOTES issue 71). Successful requests are
// not logged, which keeps volume and personal data to a minimum.
const LOGGED = new Set([401, 403, 413, 429])
const INCOMING_ID = /^[A-Za-z0-9._-]{8,80}$/
// Per-process salt: client keys can be compared within one run of the server but
// cannot be reversed to an IP address, and do not link across restarts.
const SALT = randomBytes(16)

const clientKey = (ip) =>
  createHash('sha256')
    .update(SALT)
    .update(String(ip || ''))
    .digest('hex')
    .slice(0, 12)

/**
 * Gives every request an id (reusing a well-formed one from the hosting proxy),
 * returns it as X-Request-Id, and writes one JSON line for security-relevant
 * responses. Lines hold no emails, names, bodies, query strings, cookies or IPs.
 */
function requestLog({ log = (line) => console.log(line) } = {}) {
  const counters = Object.create(null)
  const middleware = (req, res, next) => {
    // Only ids set by the hosting proxies (Netlify, then Render) are reused, so one id
    // follows a request end to end. A client's own X-Request-Id is ignored: it could
    // tie unrelated log lines together or impersonate another request.
    const incoming = req.get('x-nf-request-id') || req.get('rndr-id')
    req.id = incoming && INCOMING_ID.test(incoming) ? incoming : randomUUID()
    res.set('X-Request-Id', req.id)
    res.on('finish', () => {
      const status = res.statusCode
      if (!LOGGED.has(status) && status < 500) return
      counters[status] = (counters[status] ?? 0) + 1
      log(
        JSON.stringify({
          event: 'http',
          level: status >= 500 ? 'error' : 'warn',
          status,
          method: req.method,
          // The path only: query strings can hold search text.
          path: (req.originalUrl || req.url).split('?')[0].slice(0, 120),
          requestId: req.id,
          client: clientKey(req.ip),
          count: counters[status],
        }),
      )
    })
    next()
  }
  middleware.counters = () => ({ ...counters })
  return middleware
}

module.exports = { requestLog }
