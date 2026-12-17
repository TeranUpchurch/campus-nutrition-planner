import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from 'react'
import useAuth from '@/hooks/useAuth'
import useAiAvailable from '@/hooks/useAiAvailable'
import { useProfile } from '@/hooks/useProfile'
import { useSchedule } from '@/hooks/useSchedule'
import { useFoodLog } from '@/hooks/useFoodLog'
import { useToast } from '@/hooks/useToast'
import { accountStorageKey } from '@/data/accountStorage'
import { SCHOOL_STORAGE_KEY, selectedDiningSchool } from '@/data/dining'
import { diningSchool } from '../../../shared/diningSchools.js'
import {
  PLAN_STORAGE_KEY,
  DEFAULT_PLANNING_SETTINGS,
  compactLog,
  mealEntries,
  mealIsLogged,
  planningContextKey,
  menuSignature,
} from '@/data/planning'
import { generateMealPlan } from '@/services/planning'
import api from '@/services/api'
import { onPageReturn, pageIsHidden } from '@/utils/onPageReturn'
import {
  automaticPlanDays,
  loadWeekPlans,
  planNeedsRefresh,
  storeDatedPlan,
} from '@/data/savedPlans'
import { upcomingDates } from '../../../shared/planningWeek.js'
import { saveWithRoom } from '@/data/storageSpace'

function loadPlans(key, today) {
  return loadWeekPlans({ getItem: (key) => localStorage.getItem(key) }, key, today)
}
function loadSchool() {
  return selectedDiningSchool().id
}

function loadAIPreference(key) {
  try {
    return localStorage.getItem(key) !== 'off'
  } catch {
    return true
  }
}

export function useMealPlan(date, today, { automatic = true } = {}) {
  const { user } = useAuth()
  const { profile } = useProfile()
  const { events, storageWarning: scheduleWarning } = useSchedule()
  const { entries, saveEntries, removeEntries } = useFoodLog()
  const { showToast } = useToast()
  // Undo runs later; it must remove from the current log, not this render's.
  const removeRef = useRef(removeEntries)
  useLayoutEffect(() => {
    removeRef.current = removeEntries
  })
  const storageKey = accountStorageKey(PLAN_STORAGE_KEY, user?.id)
  const aiKey = storageKey + '.ai'
  const [savedByDate, setSavedByDate] = useState(() => loadPlans(storageKey, today))
  const saved = savedByDate[date] || { plan: null, warning: '' }
  const [dayErrors, setDayErrors] = useState({})
  const [progress, setProgress] = useState('')
  const [settings, setSettings] = useState(
    () => savedByDate[today]?.plan?.settings || DEFAULT_PLANNING_SETTINGS,
  )
  const [schoolId, setSchoolId] = useState(loadSchool)
  const [aiPreference, setAIPreference] = useState(() => loadAIPreference(aiKey))
  const aiAvailable = useAiAvailable()
  const useAI = Boolean(user) && aiAvailable && aiPreference
  const [busy, setBusy] = useState(false)
  const [busyDate, setBusyDate] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [menuCheck, setMenuCheck] = useState(null)
  const request = useRef(null)
  const attempts = useRef(new Map())
  const logging = useRef(false)
  const plan = saved.plan?.date === date ? saved.plan : null
  const menuState = menuCheck?.id === plan?.id ? menuCheck?.state || 'checking' : 'checking'
  const upcoming = useMemo(() => upcomingDates(today), [today])
  const inputs = useMemo(() => {
    const days = {}
    if (scheduleWarning) return days
    for (const day of upcoming) {
      const context = {
        schoolId,
        date: day,
        profile,
        events,
        logs: compactLog(entries, day),
        settings,
      }
      try {
        const contextKey = planningContextKey(context)
        days[day] = { context, contextKey, useAI }
      } catch {
        // Invalid setup or intake blocks generation for this date.
      }
    }
    return days
  }, [upcoming, schoolId, profile, events, entries, settings, scheduleWarning, useAI])
  const latest = useRef({ inputs, savedByDate })
  useLayoutEffect(() => {
    latest.current = { inputs, savedByDate }
  }, [inputs, savedByDate])
  const changedMenuId = menuState === 'changed' ? plan.id : undefined
  const needsReviewFor = (candidate) =>
    planNeedsRefresh(candidate, inputs[candidate.date], changedMenuId)
  const needsReview = Boolean(plan && needsReviewFor(plan))
  const ready = Boolean(inputs[date])
  const weekReady = upcoming.some((day) => inputs[day])
  // Only the day being viewed is planned automatically; other days are planned when
  // opened or with "Plan all 7 days" (AGENT_NOTES issue 47).
  const autoDays = automatic ? automaticPlanDays([], date, inputs, savedByDate, changedMenuId) : []
  const attemptKey = (day) =>
    JSON.stringify([inputs[day].contextKey, useAI, day === date ? changedMenuId : null])
  const autoKey = autoDays.map(attemptKey).join('\n')
  const pausePendingDays = () => {
    for (const day of autoDays) attempts.current.set(day, attemptKey(day))
  }

  useEffect(() => {
    const onStorage = (event) => {
      if (
        event.key === storageKey ||
        event.key?.startsWith(storageKey + '.date.') ||
        event.key === null
      )
        setSavedByDate(loadPlans(storageKey, today))
      if (event.key === SCHOOL_STORAGE_KEY || event.key === null) setSchoolId(loadSchool())
      if (event.key === aiKey || event.key === null) setAIPreference(loadAIPreference(aiKey))
    }
    window.addEventListener('storage', onStorage)
    return () => {
      window.removeEventListener('storage', onStorage)
      request.current?.abort()
    }
  }, [storageKey, aiKey, today])

  const setUseAI = (enabled) => {
    setAIPreference(enabled)
    try {
      localStorage.setItem(aiKey, enabled ? 'on' : 'off')
    } catch {
      // Keep the preference for the current dashboard when storage is unavailable.
    }
  }

  const savedPlanId = plan?.id
  const savedMenuSignature = plan?.menu.signature
  const savedMenuDate = plan?.date
  const savedSchool = plan?.schoolId
  useEffect(() => {
    if (!savedPlanId) return
    let cancelled = false
    let controller
    const checkMenu = async () => {
      controller?.abort()
      controller = new AbortController()
      const checkController = controller
      try {
        const { data } = await api.get('/dining/' + savedSchool, {
          params: { date: savedMenuDate },
          signal: checkController.signal,
        })
        if (!cancelled && !checkController.signal.aborted)
          setMenuCheck({
            id: savedPlanId,
            state: menuSignature(data) === savedMenuSignature ? 'current' : 'changed',
          })
      } catch {
        if (!cancelled && !checkController.signal.aborted)
          setMenuCheck({ id: savedPlanId, state: 'unavailable' })
      }
    }
    checkMenu()
    // Menus are cached for 5 minutes on the server, so checking more often is wasted.
    const interval = 5 * 60000
    const timer = setInterval(() => {
      if (!pageIsHidden()) checkMenu()
    }, interval)
    const stopPageReturn = onPageReturn(checkMenu, { minIntervalMs: interval })
    return () => {
      cancelled = true
      controller?.abort()
      clearInterval(timer)
      stopPageReturn()
    }
  }, [savedPlanId, savedMenuSignature, savedMenuDate, savedSchool])

  const persist = (next) => {
    const result = storeDatedPlan(
      { setItem: (key, value) => saveWithRoom(key, value) },
      storageKey,
      next,
    )
    setSavedByDate((current) => ({ ...current, [next.date]: result }))
    return !result.warning
  }
  const generateDates = async (days, automatic = false) => {
    const dates = days.filter((day) => inputs[day])
    if (request.current || !dates.length) return
    const controller = new AbortController()
    request.current = controller
    const keys = dates.map(attemptKey)
    dates.forEach((day, index) => attempts.current.set(day, keys[index]))
    setBusy(true)
    if (!automatic) {
      setError('')
      setMessage('')
    }
    setDayErrors((current) =>
      Object.fromEntries(Object.entries(current).filter(([day]) => !dates.includes(day))),
    )
    let failures = 0
    try {
      for (const [index, targetDate] of dates.entries()) {
        if (controller.signal.aborted) break
        const { context, contextKey, useAI } = inputs[targetDate]
        const inputIsCurrent = () => {
          const current = latest.current.inputs[targetDate]
          return current?.contextKey === contextKey && current.useAI === useAI
        }
        if (!inputIsCurrent()) continue
        const previous = latest.current.savedByDate[targetDate]?.plan
        if (automatic && previous && !needsReviewFor(previous)) {
          attempts.current.delete(targetDate)
          continue
        }
        setBusyDate(targetDate)
        setProgress(dates.length > 1 ? `Planning day ${index + 1} of ${dates.length}…` : '')
        const keptMeals = (previous?.schoolId === context.schoolId ? previous.meals : [])
          .filter((meal) => meal.kept && !mealIsLogged(previous, meal, context.logs))
          .map((meal) => ({
            periodId: meal.id,
            foods: meal.foods.map(({ candidateId, servings }) => ({ candidateId, servings })),
          }))
        try {
          const next = await generateMealPlan(
            { ...context, useAI, keptMeals },
            { signal: controller.signal },
          )
          if (controller.signal.aborted) break
          // A plan that does not match what was asked (say a newer server computes
          // the key differently) keeps its attempt recorded, so automatic planning
          // does not ask again at once, in a loop (AGENT_NOTES issue 99). The
          // buttons still plan again, and so do changed inputs.
          if (next.contextKey === contextKey) attempts.current.delete(targetDate)
          if (inputIsCurrent()) persist({ ...next, requestedAI: useAI })
        } catch (failure) {
          if (controller.signal.aborted) break
          const limited = [401, 429].includes(failure.status)
          if (limited) pausePendingDays()
          if (!limited && !inputIsCurrent()) continue
          failures++
          const detail = failure.message || 'Your plan could not be created. Please try again.'
          setDayErrors((current) => ({ ...current, [targetDate]: detail }))
          // Do not keep making paid requests after authentication or rate-limit failures.
          if (limited) break
        }
      }
      if (!automatic && dates.length > 1 && !controller.signal.aborted) {
        setMessage(
          failures
            ? 'Some days could not be created. Completed days remain visible; check each day for details.'
            : 'Your weekly plans have been updated. Days without published eligible foods include plan notes.',
        )
      }
    } finally {
      if (request.current === controller) request.current = null
      if (!controller.signal.aborted) {
        setBusy(false)
        setBusyDate('')
        setProgress('')
      }
    }
  }
  const generateAutomatically = useEffectEvent(() => {
    const day = autoDays.find((day) => attempts.current.get(day) !== attemptKey(day))
    if (day) generateDates([day], true)
  })
  useEffect(() => {
    if (busy || !autoKey) return
    const timer = setTimeout(() => generateAutomatically(), 350)
    return () => clearTimeout(timer)
  }, [autoKey, busy])

  const generate = () => generateDates([date])
  const generateWeek = () => generateDates(upcoming)
  const cancel = () => {
    pausePendingDays()
    request.current?.abort()
    request.current = null
    setBusy(false)
    setBusyDate('')
    setProgress('')
    setMessage('Generation stopped. Completed days remain visible; other days are unchanged.')
  }
  const updateMeal = (mealId, updater) => {
    if (!plan || busyDate === date || needsReview) return
    persist({
      ...plan,
      meals: plan.meals.map((meal) => (meal.id === mealId ? updater(meal) : meal)),
    })
    setMessage('')
  }
  const swap = (mealId) =>
    updateMeal(mealId, (meal) => {
      if (meal.kept || !meal.alternatives.length) return meal
      const [next, ...rest] = meal.alternatives
      return {
        ...meal,
        optionId: next.id,
        foods: next.foods,
        reason: next.reason,
        alternatives: [...rest, { id: meal.optionId, foods: meal.foods, reason: meal.reason }],
      }
    })
  const setPortion = (mealId, index, servings) =>
    updateMeal(mealId, (meal) => ({
      ...meal,
      foods: meal.foods.map((item, position) =>
        position === index ? { ...item, servings } : item,
      ),
      reason: 'Portions adjusted by you.',
    }))
  const toggleKeep = (mealId) => updateMeal(mealId, (meal) => ({ ...meal, kept: !meal.kept }))
  const logMeal = (meal, portions) => {
    if (
      !plan ||
      date > today ||
      busyDate === date ||
      logging.current ||
      needsReview ||
      mealIsLogged(plan, meal, entries)
    )
      return false
    logging.current = true
    try {
      const drafts = mealEntries(plan, meal).flatMap((entry, index) =>
        portions[index]?.included ? [{ ...entry, servings: Number(portions[index].servings) }] : [],
      )
      if (!drafts.length) {
        setError('Select at least one food you ate.')
        return false
      }
      const added = saveEntries(drafts)
      if (!added) {
        setError('Your meal could not be saved. Check portions and browser storage.')
        return false
      }
      setError('')
      // A toast with Undo, like Log Food (AGENT_NOTES issue 99): it stays in view
      // at the bottom, where the inline message at the top of the plan did not.
      const ids = added.map((entry) => entry.id)
      showToast({
        message: `${meal.name} added to your food log.`,
        ...(ids.length && {
          actionLabel: 'Undo',
          // Undo reports what really happened: if the browser refused the change,
          // the meal is still logged and the food log shows why.
          onAction: () => {
            if (removeRef.current(ids))
              showToast({ message: `${meal.name} removed from your food log.` })
            else
              showToast({
                message: `${meal.name} could not be removed. It is still in your food log.`,
              })
          },
        }),
      })
      return true
    } finally {
      logging.current = false
    }
  }
  return {
    plan,
    timezone: diningSchool(schoolId).timezone,
    isFuture: date > today,
    profile,
    entries,
    events,
    savedByDate,
    weekMissing: upcoming.some((day) => inputs[day] && !savedByDate[day]?.plan),
    dayErrors,
    progress,
    needsReviewFor,
    generateWeek,
    cancel,
    settings,
    setSettings,
    useAI,
    setUseAI,
    aiAvailable,
    user,
    ready,
    weekReady,
    busy,
    busyDate,
    busyForDay: busyDate === date,
    error: error || dayErrors[date] || '',
    message,
    needsReview,
    menuState,
    warning: saved.warning || scheduleWarning,
    savedLocally: !saved.warning,
    generate,
    swap,
    setPortion,
    toggleKeep,
    logMeal,
  }
}
