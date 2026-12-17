/**
 * useProfile — loads, saves, and clears the nutrition profile.
 *
 * Frontend-only persistence via localStorage. Returns the raw form-shape
 * profile plus helpers; goal math lives in `data/requirements.js` and the
 * Dashboard consumes the same shape through `getNutrientGoals(profile)`.
 */
import { useCallback, useEffect, useState } from 'react'
import {
  PROFILE_EMPTY,
  PROFILE_STORAGE_KEY,
  normalizeProfile,
  readStoredProfile as readProfile,
} from '@shared/profile'
import useAuth from '@/hooks/useAuth'
import { accountStorageKey } from '@/data/accountStorage'
import {
  STORAGE_FULL_MESSAGE,
  announceSaved,
  isQuotaError,
  saveWithRoom,
} from '@/data/storageSpace'

const SAVE_FAILED_MESSAGE =
  'This browser did not let the profile be saved, so nothing changed. Check that it allows this site to store data, then try again.'

// Only known fields with sensible values reach the pages.
function readStoredProfile(storageKey) {
  try {
    return readProfile(localStorage.getItem(storageKey))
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

  // Returns '' when saved, or a message saying why not. Pages show the message
  // instead of "saved": a profile that only lived in memory would be gone after
  // a reload while the student believed it was kept.
  const saveProfile = useCallback(
    (next) => {
      const merged = { ...PROFILE_EMPTY, ...next }
      try {
        saveWithRoom(storageKey, JSON.stringify(normalizeProfile(merged)))
      } catch (error) {
        return isQuotaError(error) ? STORAGE_FULL_MESSAGE : SAVE_FAILED_MESSAGE
      }
      setProfile(merged)
      setSavedAt(new Date().toISOString())
      return ''
    },
    [storageKey],
  )

  const clearProfile = useCallback(() => {
    setProfile({ ...PROFILE_EMPTY })
    try {
      localStorage.removeItem(storageKey)
      announceSaved(storageKey)
    } catch {
      /* storage unavailable — in-memory state is already cleared */
    }
    setSavedAt(null)
  }, [storageKey])

  return { profile, saveProfile, clearProfile, savedAt }
}

export default useProfile
