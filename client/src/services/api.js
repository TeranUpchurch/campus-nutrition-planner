import axios from 'axios'

/**
 * The one and only axios instance for the app.
 *
 * Every request goes through here so that base URLs, auth headers and error
 * shaping live in exactly one place. Import `api` from services/* — never
 * import axios directly inside a component or hook.
 *
 * Keep requests same-origin for the session cookie. Vite proxies `/api` in
 * development, and Netlify proxies it to Render in production.
 */
const api = axios.create({
  baseURL: '/api',
  timeout: 10000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
    'X-CNP-Request': '1',
  },
})

// Turn every failure into one predictable shape: { message, status, data }.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status ?? 0
    const message =
      error.response?.data?.message ||
      (status === 0 ? 'Network error — is the API running on port 5000?' : 'Something went wrong')

    return Promise.reject({ message, status, data: error.response?.data ?? null })
  },
)

export default api
