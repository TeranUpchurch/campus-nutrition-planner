/**
 * Operational (expected) HTTP error. Throw this from controllers so the shared
 * error middleware can respond with the right status code:
 *
 *   throw new ApiError(404, 'Todo not found');
 */
class ApiError extends Error {
  constructor(statusCode, message) {
    super(message)
    this.name = 'ApiError'
    this.statusCode = statusCode
    this.isOperational = true
    Error.captureStackTrace(this, this.constructor)
  }
}

module.exports = ApiError
