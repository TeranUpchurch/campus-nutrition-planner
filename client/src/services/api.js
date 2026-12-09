import { assertJsonResponse, toApiError } from './apiErrors.js'

/**
 * The one and only API client for the app (built on the browser's fetch, so no
 * HTTP library is downloaded).
 *
 * Every request goes through here so that base URLs, headers, timeouts and
 * error shaping live in exactly one place. Import `api` from services/* and
 * call `api.get(url, options)` or `api.post(url, body, options)`; options are
 * `{ params, signal, timeout }`. A success resolves to `{ data, status, headers }`;
 * every failure rejects with the app error shape from apiErrors.js.
 *
 * Keep requests same-origin for the session cookie. Vite proxies `/api` in
 * development, and Netlify proxies it to Render in production.
 */
const BASE_URL = '/api'
const DEFAULT_TIMEOUT_MS = 10000
const HEADERS = { 'Content-Type': 'application/json', 'X-CNP-Request': '1' }

function withParams(url, params) {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(params || {})) {
    if (value !== undefined && value !== null) query.append(key, String(value))
  }
  const text = query.toString()
  return text ? `${url}${url.includes('?') ? '&' : '?'}${text}` : url
}

function parse(text) {
  if (!text) return ''
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

async function request(
  method,
  url,
  body,
  { params, signal, timeout = DEFAULT_TIMEOUT_MS, keepalive = false } = {},
) {
  if (signal?.aborted) throw toApiError({ name: 'CanceledError' })
  const controller = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeout)
  const cancel = () => controller.abort()
  signal?.addEventListener('abort', cancel, { once: true })
  try {
    let response
    try {
      response = await fetch(BASE_URL + withParams(url, params), {
        method,
        credentials: 'include',
        headers: HEADERS,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: controller.signal,
        // Lets a last sync push finish while the page closes (plan task D3).
        ...(keepalive ? { keepalive: true } : {}),
      })
    } catch {
      if (timedOut) throw toApiError({ code: 'ECONNABORTED' })
      if (signal?.aborted) throw toApiError({ name: 'CanceledError' })
      throw toApiError({ code: 'ERR_NETWORK' })
    }
    let text
    try {
      text = await response.text()
    } catch {
      if (timedOut) throw toApiError({ code: 'ECONNABORTED' })
      if (signal?.aborted) throw toApiError({ name: 'CanceledError' })
      throw toApiError({ code: 'ERR_NETWORK' })
    }
    const result = { data: parse(text), status: response.status, headers: response.headers }
    if (!response.ok) throw toApiError({ response: result })
    return assertJsonResponse(result)
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', cancel)
  }
}

const api = {
  get: (url, options) => request('GET', url, undefined, options),
  post: (url, body, options) => request('POST', url, body, options),
  // Writes need a JSON body for the server's request check, so DELETE sends {}.
  delete: (url, options) => request('DELETE', url, {}, options),
}

export default api
