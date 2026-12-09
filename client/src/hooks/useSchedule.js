import { useEffect, useState } from 'react'
import useAuth from '@/hooks/useAuth'
import { accountStorageKey } from '@/data/accountStorage'
import {
  SCHEDULE_STORAGE_KEY,
  normalizeScheduleEvent,
  validateScheduleEvent,
} from '@/data/schedule'

function readStoredSchedule(storageKey) {
  try {
    const stored = localStorage.getItem(storageKey)
    if (!stored) return { events: [], storageWarning: '' }
    const parsed = JSON.parse(stored)
    if (!Array.isArray(parsed)) throw new Error('Invalid saved schedule')
    const ids = new Set()
    const events = parsed.map(normalizeScheduleEvent).filter((event) => {
      if (!event.id || ids.has(event.id) || Object.keys(validateScheduleEvent(event)).length > 0) {
        return false
      }
      ids.add(event.id)
      return true
    })
    return {
      events,
      storageWarning:
        events.length === parsed.length
          ? ''
          : 'Some saved events could not be loaded. Please check your schedule.',
    }
  } catch {
    return {
      events: [],
      storageWarning:
        'Your saved schedule could not be loaded. Browser storage may be unavailable.',
    }
  }
}

/** Browser persistence mirrors useProfile until account-backed storage exists. */
export function useSchedule() {
  const { user } = useAuth()
  const storageKey = accountStorageKey(SCHEDULE_STORAGE_KEY, user?.id)
  const [{ events, storageWarning }, setSchedule] = useState(() => readStoredSchedule(storageKey))

  useEffect(() => {
    const onStorage = (event) => {
      if (event.key === storageKey || event.key === null)
        setSchedule(readStoredSchedule(storageKey))
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [storageKey])

  const saveEvents = (next) => {
    let persisted = true
    try {
      localStorage.setItem(storageKey, JSON.stringify(next))
    } catch {
      persisted = false
    }
    setSchedule({
      events: next,
      storageWarning: persisted
        ? ''
        : 'Your changes could not be saved in this browser. They will be lost when you leave this page.',
    })
    return persisted
  }

  const saveEvent = (draft) => {
    const event = normalizeScheduleEvent(draft)
    if (Object.keys(validateScheduleEvent(event)).length > 0) return false
    if (!event.id) event.id = crypto.randomUUID()
    const next = events.some((item) => item.id === event.id)
      ? events.map((item) => (item.id === event.id ? event : item))
      : [...events, event]
    return saveEvents(next)
  }

  const deleteEvent = (id) => saveEvents(events.filter((event) => event.id !== id))

  return { events, storageWarning, saveEvent, deleteEvent }
}
