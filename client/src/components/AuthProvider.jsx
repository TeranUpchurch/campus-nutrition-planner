import { useCallback, useEffect, useRef, useState } from 'react'
import { AuthContext } from '@/context/AuthContext'
import api from '@/services/api'
import { onPageReturn } from '@/utils/onPageReturn'
import { newId } from '@/utils/id'

const AUTH_CHANGE_KEY = 'cnp.auth.changed'
// The free Render instance sleeps when idle and takes up to about a minute to
// wake (AGENT_NOTES issues 6, 20). The first check and manual retries wait that
// long; failing after the normal 10 s would drop a signed-in student into guest
// mode while the server is still starting.
const COLD_START_TIMEOUT_MS = 45000

const SESSION_MESSAGES = {
  // Guests see this too, so it doesn't assume an account (docs/UX_PLAN.md, U18).
  timeout:
    'The server is still waking up, so sign-in and dining menus may not work yet. Anything you log is still saved in this browser.',
  default:
    'We can’t reach the server right now, so sign-in and dining menus may not work. Anything you log is still saved in this browser.',
}

function announceChange() {
  try {
    localStorage.setItem(AUTH_CHANGE_KEY, newId())
  } catch {
    // Cookies still work when browser storage is unavailable.
  }
}

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [sessionError, setSessionError] = useState('')
  const [accountError, setAccountError] = useState('')
  const sequence = useRef({ version: 0 })

  const refreshSession = useCallback(async ({ timeout } = {}) => {
    const tracker = sequence.current
    const version = ++tracker.version
    try {
      const { data } = await api.get('/auth/me', timeout ? { timeout } : undefined)
      if (version !== tracker.version) return
      setUser(data.user)
      setSessionError('')
    } catch (error) {
      if (version !== tracker.version) return
      if (error.status === 401) {
        setUser(null)
        setSessionError('')
      } else {
        setSessionError(SESSION_MESSAGES[error.kind] || SESSION_MESSAGES.default)
      }
    } finally {
      if (version === tracker.version) setLoading(false)
    }
  }, [])

  useEffect(() => {
    const tracker = sequence.current
    const initialCheck = setTimeout(() => refreshSession({ timeout: COLD_START_TIMEOUT_MS }), 0)
    const onStorage = (event) => {
      if (event.key === AUTH_CHANGE_KEY || event.key === null) refreshSession()
    }
    // Sign-in/out in another tab arrives at once through `storage`; returning to the
    // tab re-checks at most once a minute (issues 6, 26).
    window.addEventListener('storage', onStorage)
    const stopPageReturn = onPageReturn(() => refreshSession(), { minIntervalMs: 60000 })
    return () => {
      clearTimeout(initialCheck)
      tracker.version++
      window.removeEventListener('storage', onStorage)
      stopPageReturn()
    }
  }, [refreshSession])

  const authenticate = async (action, credentials) => {
    const { data } = await api.post(`/auth/${action}`, credentials)
    sequence.current.version++
    setUser(data.user)
    setSessionError('')
    setLoading(false)
    announceChange()
    return data.user
  }
  // `everywhere` ends every session of the account (plan task S7).
  const logout = async ({ everywhere = false } = {}) => {
    setAccountError('')
    try {
      await api.post(everywhere ? '/auth/logout-everywhere' : '/auth/logout', {})
    } catch (error) {
      setAccountError(error.message || 'Could not sign out. Please try again.')
      throw error
    }
    sequence.current.version++
    setUser(null)
    setSessionError('')
    announceChange()
  }
  // Delete my account: the server removes the account, its synced entries and
  // every session; the caller removes this browser's copy.
  const deleteAccount = async (password) => {
    await api.post('/auth/delete-account', { password })
    sequence.current.version++
    setUser(null)
    setSessionError('')
    announceChange()
  }
  const retrySession = () => refreshSession({ timeout: COLD_START_TIMEOUT_MS })
  const dismissAccountNotice = () => {
    setSessionError('')
    setAccountError('')
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        sessionError,
        accountError,
        refreshSession,
        retrySession,
        dismissAccountNotice,
        authenticate,
        logout,
        deleteAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}
