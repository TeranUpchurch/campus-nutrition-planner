const env = require('../config/env')

/**
 * Single place where every error becomes a JSON response.
 * Must keep all four parameters — that signature is what makes Express treat
 * this function as error-handling middleware.
 */
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let statusCode = err.statusCode || 500
  let message = err.message || 'Internal Server Error'

  // Mongoose schema validation failed.
  if (err.name === 'ValidationError') {
    statusCode = 400
    message = Object.values(err.errors)
      .map((validationError) => validationError.message)
      .join(', ')
  }

  // Mongoose could not cast a value (bad ObjectId, wrong type, ...).
  if (err.name === 'CastError') {
    statusCode = 400
    message = `Invalid ${err.path}: ${err.value}`
  }

  // Duplicate key violation from a unique index.
  if (err.code === 11000) {
    statusCode = 409
    message = `Duplicate value for: ${Object.keys(err.keyValue || {}).join(', ') || 'unique field'}`
  }

  // Unexpected errors deserve a full stack trace in the server log.
  if (statusCode >= 500) {
    console.error('Unhandled error:', err)
  }

  res.status(statusCode).json({
    message,
    ...(env.NODE_ENV === 'development' ? { stack: err.stack } : {}),
  })
}

module.exports = errorHandler
