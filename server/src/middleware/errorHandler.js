const env = require('../config/env')

// Fixed, user-safe text for each status. Never derived from request input.
const GENERIC_MESSAGES = {
  400: 'The request could not be processed.',
  401: 'Please sign in.',
  403: 'This request is not allowed.',
  404: 'Not found.',
  405: 'Method not allowed.',
  409: 'This conflicts with existing data.',
  413: 'The request is too large.',
  415: 'Unsupported content type.',
  429: 'Too many requests. Please wait a moment and try again.',
  500: 'Something went wrong on our side. Please try again.',
  503: 'The service is temporarily unavailable. Please try again.',
}

// body-parser (express.json) error types mapped to messages that do not echo the body.
const BODY_PARSER_MESSAGES = {
  'entity.parse.failed': 'The request body is not valid JSON.',
  'entity.too.large': 'The request is too large.',
  'encoding.unsupported': 'Unsupported content encoding.',
  'charset.unsupported': 'Unsupported content type.',
}

function genericMessage(statusCode) {
  return (
    GENERIC_MESSAGES[statusCode] ||
    (statusCode >= 500 ? GENERIC_MESSAGES[500] : GENERIC_MESSAGES[400])
  )
}

/**
 * Work out the status and the message that is safe to send to the client.
 *
 * Only messages the app wrote itself (ApiError) and Mongoose schema messages
 * (also written by us) are passed through. Everything else
 * gets fixed text, so internal details and user input are never reflected.
 */
function describeError(err) {
  if (err.name === 'ValidationError' && err.errors) {
    const messages = Object.values(err.errors).map((error) => error.message)
    return { statusCode: 400, message: messages.join(', ') || genericMessage(400) }
  }
  // Mongoose could not cast a value (bad ObjectId, wrong type, ...). Do not echo the value.
  if (err.name === 'CastError') {
    return { statusCode: 400, message: `Invalid ${err.path || 'value'}.` }
  }
  if (err.code === 11000) {
    return { statusCode: 409, message: genericMessage(409) }
  }

  const raw = Number(err.statusCode || err.status)
  const statusCode = Number.isInteger(raw) && raw >= 400 && raw <= 599 ? raw : 500

  if (BODY_PARSER_MESSAGES[err.type]) {
    return { statusCode, message: BODY_PARSER_MESSAGES[err.type] }
  }
  // ApiError messages are written by us for users (including 502/504 dining messages).
  if (err.isOperational && err.message) {
    return { statusCode, message: err.message }
  }
  return { statusCode, message: genericMessage(statusCode) }
}

/**
 * Logs a 500 for the server log only, and even there without the error message:
 * database errors can quote stored values such as an email address (issue 71),
 * and AI or body errors can quote what the student sent.
 */
function logUnhandledError(err, req) {
  console.error(
    JSON.stringify({
      event: 'unhandled-error',
      requestId: req.id,
      method: req.method,
      path: req.path,
      name: err?.name,
      code: err?.code,
      stack: String(err?.stack || '')
        .split('\n')
        .slice(1, 8)
        .map((line) => line.trim()),
    }),
  )
}

/**
 * Single place where every error becomes a JSON response.
 * Must keep all four parameters — that signature is what makes Express treat
 * this function as error-handling middleware.
 */
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  const { statusCode, message } = describeError(err)

  if (statusCode >= 500) logUnhandledError(err, req)

  res.status(statusCode).json({
    message,
    ...(env.NODE_ENV === 'development' ? { stack: err.stack } : {}),
  })
}

module.exports = errorHandler
module.exports.describeError = describeError
module.exports.logUnhandledError = logUnhandledError
