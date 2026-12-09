import { useCallback, useEffect, useRef, useState } from 'react'
import { AuthContext } from '@/context/AuthContext'
import api from '@/services/api'

const AUTH_CHANGE_KEY = 'cnp.auth.changed'

function announceChange() {
  try {
    localStorage.setItem(AUTH_CHANGE_KEY, crypto.randomUUID())
  } catch {
    // Cookies still work when browser storage is unavailable.
  }
}

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [sessionError, setSessionError] = useState('')
  const sequence = useRef({ version: 0 })

  const refreshSession = useCallback(async () => {
    const tracker = sequence.current
    const version = ++tracker.version
    try {
      const { data } = await api.get('/auth/me')
      if (version !== tracker.version) return
      setUser(data.user)
      setSessionError('')
    } catch (error) {
      if (version !== tracker.version) return
      if (error.status === 401) {
        setUser(null)
        setSessionError('')
      } else {
        setSessionError('We could not check your account. Check your connection and try again.')
      }
    } finally {
      if (version === tracker.version) setLoading(false)
    }
  }, [])

  useEffect(() => {
    const tracker = sequence.current
    const initialCheck = setTimeout(refreshSession, 0)
    const onStorage = (event) => {
      if (event.key === AUTH_CHANGE_KEY || event.key === null) refreshSession()
    }
    window.addEventListener('storage', onStorage)
    window.addEventListener('focus', refreshSession)
    return () => {
      clearTimeout(initialCheck)
      tracker.version++
      window.removeEventListener('storage', onStorage)
      window.removeEventListener('focus', refreshSession)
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
  const logout = async () => {
    await api.post('/auth/logout', {})
    sequence.current.version++
    setUser(null)
    setSessionError('')
    announceChange()
  }

  return (
    <AuthContext.Provider
      value={{ user, loading, sessionError, refreshSession, authenticate, logout }}
    >
      {children}
    </AuthContext.Provider>
  )
}
