import { useEffect, useState } from 'react'
import { fetchDiningFood } from '@/services/dining'

export function useDiningFood(item, location, enabled) {
  const { schoolId, date, mealId, stationId } = location ?? {}
  const itemId = item?.detailUrl ? item.id : null
  const key =
    itemId && schoolId ? JSON.stringify([schoolId, date, mealId, stationId, itemId]) : null
  const [snapshot, setSnapshot] = useState(null)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (!enabled || !key) return undefined
    const controller = new AbortController()
    fetchDiningFood(schoolId, date, mealId, stationId, itemId, controller.signal)
      .then((food) => {
        if (!controller.signal.aborted) setSnapshot({ key, attempt, food, error: '' })
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setSnapshot({ key, attempt, food: null, error: error.message })
      })
    return () => controller.abort()
  }, [key, enabled, schoolId, date, mealId, stationId, itemId, attempt])
  const current = snapshot?.key === key && snapshot.attempt === attempt
  return {
    food: current ? (snapshot.food ?? item) : item,
    loading: Boolean(enabled && key && !current),
    error: current ? snapshot.error : '',
    retry: () => setAttempt((value) => value + 1),
  }
}
