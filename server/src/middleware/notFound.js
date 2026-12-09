const ApiError = require('../utils/ApiError')

/**
 * Catches every request that no route matched.
 *
 * Note: Express 5 uses path-to-regexp v8, so a wildcard route such as
 * `app.get('*')` now throws. Using `app.use(notFound)` (or the named wildcard
 * `/ *splat`) is both valid and simpler.
 */
function notFound(req, res, next) {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`))
}

module.exports = notFound
