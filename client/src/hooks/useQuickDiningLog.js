import { useCallback, useLayoutEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { campusToday } from '@/data/dining'
import { fetchDiningFood } from '@/services/dining'
import { useFoodLog } from '@/hooks/useFoodLog'
import { useToast } from '@/hooks/useToast'
import { MEALS, foodLogLink, quickDiningEntry } from '@shared/foodLog'
import { campusMinute } from '@shared/planningEligibility'

/**
 * The Log button on a dining card: one serving goes straight into the log, with
 * Undo in the toast, because logging in a tap is what the app is for. Anything
 * a student should check first (no calories published, a future menu, details
 * that fail to load) opens the review on Log Food instead, as it always did.
 * The function is stable, so the memoized menu does not re-render on each log.
 */
export function useQuickDiningLog() {
  const foodLog = useFoodLog()
  const { showToast } = useToast()
  const navigate = useNavigate()
  // A tap can wait on the food's details while other foods are logged; the save
  // and the toast's Undo must use the food log as it is then, not as it was.
  const latest = useRef(foodLog)
  useLayoutEffect(() => {
    latest.current = foodLog
  })

  return useCallback(
    async ({ item, menu, meal, station }) => {
      const review = () => navigate(foodLogLink({ item, menu, meal, station }))
      let food = item
      if (item.detailUrl && !item.nutrition.length) {
        try {
          food = await fetchDiningFood(menu.school.id, menu.date, meal.id, station.id, item.id)
        } catch {
          return review()
        }
      }
      const now = new Date()
      const draft = quickDiningEntry(food, menu, meal, station, {
        today: campusToday(now, menu.timezone),
        minute: campusMinute(now, menu.timezone),
      })
      const saved = draft && latest.current.saveEntry(draft)
      if (!saved) return review()
      const mealName = MEALS.find((option) => option.id === saved.meal).name.toLowerCase()
      showToast({
        message: `${saved.name} added to ${mealName}.`,
        actionLabel: 'Undo',
        onAction: () => {
          if (latest.current.removeEntry(saved.id)) showToast({ message: `${saved.name} removed.` })
        },
      })
    },
    [navigate, showToast],
  )
}
