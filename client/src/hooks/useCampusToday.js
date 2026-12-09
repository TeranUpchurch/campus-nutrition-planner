import { useEffect, useState } from 'react'
import { campusToday, SCHOOL_STORAGE_KEY } from '@/data/dining'

/** Refresh an open dashboard when the campus calendar day changes. */
export function useCampusToday() {
  const [today, setToday] = useState(campusToday)
  useEffect(() => {
    const refresh = () => setToday(campusToday())
    const onStorage = (event) => {
      if (event.key === SCHOOL_STORAGE_KEY || event.key === null) refresh()
    }
    const timer = window.setInterval(refresh, 60000)
    window.addEventListener('focus', refresh)
    window.addEventListener('storage', onStorage)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', refresh)
      window.removeEventListener('storage', onStorage)
    }
  }, [])
  return today
}
