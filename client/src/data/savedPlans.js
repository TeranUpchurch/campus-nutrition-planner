import { readSavedPlan } from './planning.js'
import { datedPlanKey, planWindowDates } from '../../../shared/planningWeek.js'
import { saveFailureMessage } from './storageSpace.js'

export function planNeedsRefresh(plan, input, changedMenuId) {
  return (
    !plan ||
    !input ||
    plan.contextKey !== input.contextKey ||
    (plan.requestedAI ?? plan.mode === 'claude') !== input.useAI ||
    plan.id === changedMenuId
  )
}

export function automaticPlanDays(upcoming, selectedDate, inputs, savedByDate, changedMenuId) {
  const dates = [selectedDate, ...upcoming.filter((day) => day !== selectedDate)]
  return dates.filter(
    (day) => inputs[day] && planNeedsRefresh(savedByDate[day]?.plan, inputs[day], changedMenuId),
  )
}

export function loadWeekPlans(storage, baseKey, today) {
  return Object.fromEntries(
    planWindowDates(today).map((date) => {
      try {
        const raw = storage.getItem(datedPlanKey(baseKey, date)) ?? storage.getItem(baseKey)
        return [date, readSavedPlan(raw, date)]
      } catch {
        return [
          date,
          {
            plan: null,
            warning: 'Browser storage is unavailable. Plans cannot be saved right now.',
          },
        ]
      }
    }),
  )
}

export function storeDatedPlan(storage, baseKey, plan) {
  try {
    storage.setItem(datedPlanKey(baseKey, plan.date), JSON.stringify(plan))
    return { plan, warning: '' }
  } catch (error) {
    return {
      plan,
      warning: saveFailureMessage(
        error,
        'This plan could not be saved in your browser. It will be lost when you leave this page.',
      ),
    }
  }
}
