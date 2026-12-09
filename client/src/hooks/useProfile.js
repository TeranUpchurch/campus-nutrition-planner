/**
 * useProfile — loads, saves, and clears the nutrition profile.
 *
 * Frontend-only persistence via localStorage. Returns the raw form-shape
 * profile plus helpers; goal math lives in `data/requirements.js` and the
 * Dashboard consumes the same shape through `getNutrientGoals(profile)`.
 */
import { useCallback, useEffect, useState } from 'react'
import { PROFILE_EMPTY, PROFILE_STORAGE_KEY, normalizeProfile } from '@/data/profile'
import useAuth from '@/hooks/useAuth'
import { accountStorageKey } from '@/data/accountStorage'

function readStoredProfile(storageKey) {
  try {
    const raw = localStorage.getItem(storageKey)
    if (!raw) return { ...PROFILE_EMPTY }
    const parsed = JSON.parse(raw)
    return { ...PROFILE_EMPTY, ...parsed }
  } catch {
    return { ...PROFILE_EMPTY }
  }
}

export function useProfile() {
  const { user } = useAuth()
  const storageKey = accountStorageKey(PROFILE_STORAGE_KEY, user?.id)
  const [profile, setProfile] = useState(() => readStoredProfile(storageKey))
  const [savedAt, setSavedAt] = useState(() => {
    try {
      return localStorage.getItem(storageKey) ? 'saved' : null
    } catch {
      return null
    }
  })

  useEffect(() => {
    const onStorage = (event) => {
      if (event.key === storageKey || event.key === null) setProfile(readStoredProfile(storageKey))
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [storageKey])

  const saveProfile = useCallback(
    (next) => {
      const merged = { ...PROFILE_EMPTY, ...next }
      setProfile(merged)
      try {
        localStorage.setItem(storageKey, JSON.stringify(normalizeProfile(merged)))
        setSavedAt(new Date().toISOString())
      } catch {
        setSavedAt(null)
      }
    },
    [storageKey],
  )

  const clearProfile = useCallback(() => {
    setProfile({ ...PROFILE_EMPTY })
    try {
      localStorage.removeItem(storageKey)
    } catch {
      /* storage unavailable — in-memory state is already cleared */
    }
    setSavedAt(null)
  }, [storageKey])

  return { profile, saveProfile, clearProfile, savedAt }
}

export default useProfile
