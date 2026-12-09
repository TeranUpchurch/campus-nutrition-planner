/**
 * Pure helpers that turn API results into the app's single error shape:
 *   { message, status, kind, data }
 *
 * `kind` lets screens choose wording and actions without parsing messages:
 *   offline | timeout | rate-limited | server | client | invalid | canceled
 *
 * Messages are written for students, never for developers (AGENT_NOTES issue 75),
 * and raw HTML or very long server text is never shown.
 */

export const API_MESSAGES = {
  offline:
    'You appear to be offline, or the service is not responding. Check your connection and try again.',
  timeout: 'This is taking longer than usual. Please try again.',
  'rate-limited': 'Too many requests. Please wait a moment and try again.',
  server: 'The service is having trouble right now. Please try again in a moment.',
  client: 'Something went wrong. Please try again.',
  invalid: 'The service sent an unexpected reply. Please try again.',
  canceled: 'The request was canceled.',
}

function kindForStatus(status) {
  if (status === 429) return 'rate-limited'
  if (status >= 500) return 'server'
  return 'client'
}

/** A server message is only shown when it is short plain text from our JSON API. */
function serverMessage(data) {
  const message = data && typeof data === 'object' ? data.message : null
  return typeof message === 'string' && message.trim() && message.length <= 300 ? message : null
}

/** Convert a request failure (or anything thrown) into the app error shape. */
export function toApiError(error) {
  if (error?.kind && 'status' in error) return error // already converted
  if (error?.code === 'ERR_CANCELED' || error?.name === 'CanceledError') {
    return { message: API_MESSAGES.canceled, status: 0, kind: 'canceled', data: null }
  }
  const response = error?.response
  if (!response) {
    const kind =
      error?.code === 'ECONNABORTED' || error?.code === 'ETIMEDOUT' ? 'timeout' : 'offline'
    return { message: API_MESSAGES[kind], status: 0, kind, data: null }
  }
  const status = response.status ?? 0
  const kind = kindForStatus(status)
  const data = response.data && typeof response.data === 'object' ? response.data : null
  // A 500 is an unexpected failure: its text is never meant for students. Deliberate
  // replies (4xx, and 502-504 such as "the dining menu is taking too long") are shown.
  const message = (status !== 500 && serverMessage(data)) || API_MESSAGES[kind]
  return { message, status, kind, data }
}

function contentType(headers) {
  if (!headers) return ''
  const value =
    typeof headers.get === 'function' ? headers.get('content-type') : headers['content-type']
  return String(value || '').toLowerCase()
}

/**
 * Successful replies must be JSON (or empty, like 204). A proxy or a waking
 * server can answer 200 with an HTML page; treat that as an error instead of
 * handing a string to code that expects an object (issue 74).
 */
export function assertJsonResponse(response) {
  const empty = response.status === 204 || response.data === '' || response.data == null
  if (empty || contentType(response.headers).includes('json')) return response
  throw { message: API_MESSAGES.invalid, status: 502, kind: 'invalid', data: null }
}
