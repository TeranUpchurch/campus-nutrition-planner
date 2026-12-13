import { formatAmount } from '@shared/foodLog'
import { t } from '@/i18n'

/** "45 min · about 320 kcal burned" for a day's totals (plan task M11). */
export function exerciseTotalText(totals) {
  if (totals.calories === null) return t('exercise.totalMinutes', { count: totals.minutes })
  const calories = formatAmount(totals.calories)
  return totals.estimated
    ? t('exercise.totalAbout', { count: totals.minutes, calories })
    : t('exercise.total', { count: totals.minutes, calories })
}
