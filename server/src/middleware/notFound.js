const ApiError = require('../utils/ApiError')

/**
 * Catches every request that no route matched.
 *
 * The message is fixed text: echoing the requested path would reflect user
 * input back in the response (AGENT_NOTES issue 48).
 *
 * Note: Express 5 uses path-to-regexp v8, so a wildcard route such as
 * `app.get('*')` now throws. Using `app.use(notFound)` (or the named wildcard
 * `/ *splat`) is both valid and simpler.
 */
function notFound(req, res, next) {
  next(new ApiError(404, 'This API route does not exist.'))
}

module.exports = notFound
