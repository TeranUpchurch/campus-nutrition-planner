import { formatAmount } from '@shared/foodLog'
import { formatNumber } from '@shared/locale'

/** "45 min · about 320 kcal burned" for a day's totals (plan task M11). */
export function exerciseTotalText(totals) {
  if (totals.calories === null) return `${formatNumber(totals.minutes)} min`
  const calories = formatAmount(totals.calories)
  return totals.estimated
    ? `${formatNumber(totals.minutes)} min · about ${calories} kcal burned`
    : `${formatNumber(totals.minutes)} min · ${calories} kcal burned`
}
