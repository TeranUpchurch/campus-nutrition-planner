import { useEffect, useState } from 'react'
import { fetchDiningMenu } from '@/services/dining'

export function useDiningMenu(schoolId, date) {
  const [attempt, setAttempt] = useState(0)
  const [snapshot, setSnapshot] = useState({
    key: '',
    schoolId: '',
    menu: null,
    availableDates: [],
    error: '',
  })
  const requestKey = `${schoolId}:${date}:${attempt}`

  useEffect(() => {
    if (!schoolId) return undefined
    const controller = new AbortController()
    let cancelled = false
    fetchDiningMenu(schoolId, date, controller.signal)
      .then((menu) => {
        if (!cancelled)
          setSnapshot({
            key: requestKey,
            schoolId,
            menu,
            availableDates: menu.availableDates,
            error: '',
          })
      })
      .catch((error) => {
        if (!cancelled)
          setSnapshot((previous) => ({
            ...previous,
            key: requestKey,
            schoolId,
            availableDates: previous.schoolId === schoolId ? previous.availableDates : [],
            menu: null,
            // services/api.js already words offline, slow and server failures for students.
            error: error.message || 'The dining service is unavailable. Try again in a moment.',
          }))
      })
    return () => {
      cancelled = true
      controller.abort()
    }
  }, [schoolId, date, requestKey])

  const current = snapshot.key === requestKey
  return {
    menu: current ? snapshot.menu : null,
    availableDates: snapshot.schoolId === schoolId ? snapshot.availableDates : [],
    error: current ? snapshot.error : '',
    loading: Boolean(schoolId) && !current,
    reload: () => setAttempt((value) => value + 1),
  }
}
