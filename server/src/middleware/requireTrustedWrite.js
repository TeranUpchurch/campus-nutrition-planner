const env = require('../config/env')

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

/**
 * CSRF guard for every state-changing request (AGENT_NOTES issue 35).
 *
 * A browser can only send the custom `X-CNP-Request: 1` header and a JSON body
 * cross-site after a CORS preflight, which only CLIENT_ORIGIN passes. The Origin
 * check also blocks sibling sites. Requests without an Origin (curl, server
 * tools) are allowed as long as they send the header.
 *
 * Mount it on any router that changes data:
 *   router.use(requireTrustedWrite())
 */
function requireTrustedWrite({ clientOrigin = env.CLIENT_ORIGIN } = {}) {
  return (req, res, next) => {
    if (SAFE_METHODS.has(req.method)) return next()
    const origin = req.get('Origin')
    if (
      req.get('X-CNP-Request') !== '1' ||
      !req.is('application/json') ||
      (origin && origin !== clientOrigin)
    ) {
      return res
        .status(403)
        .json({ message: 'This request could not be verified. Refresh and try again.' })
    }
    next()
  }
}

module.exports = { requireTrustedWrite }
