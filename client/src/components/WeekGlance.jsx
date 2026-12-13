import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import AppIcon from '@/components/AppIcon'
import { formatTotal } from '@shared/foodLog'
import { fullDayName, weekOf, weekdayInitial } from '@/data/logDay'
import { averageDays, dailySummaries, niceMaximum } from '@/data/trends'
import { ROUTES } from '@/utils/navigation'
import { formatNumber } from '@shared/locale'
import './WeekGlance.css'

const dayClass = (day, date, today) =>
  [day === date && 'is-current', day > today && 'is-future'].filter(Boolean).join(' ') || undefined

/**
 * "This week" at a glance on Today (design refresh, after the highlight cards in
 * Apple Health): calories for Monday to Sunday of the chosen day's week, the
 * calorie target as a dashed line, and the average over the days with food.
 * Days without food show no bar (a gap, not a zero), as on Trends. The bars are
 * decoration for sighted readers; screen readers get the same numbers as text.
 */
export default function WeekGlance({ entries, date, today, target }) {
  const days = useMemo(() => dailySummaries(entries, weekOf(date)), [entries, date])
  const values = days.map((day) => (day.knownCounts.calories ? day.totals.calories : null))
  const { loggedDays, averages } = averageDays(days)
  const hasTarget = Number.isFinite(target) && target > 0
  const top = niceMaximum(
    Math.max(0, ...values.filter((value) => value !== null), hasTarget ? target : 0),
  )
  const height = (value) => `${Math.max(4, Math.min(100, (value / top) * 100))}%`
  const spoken = days
    .filter((day) => day.date <= today)
    .map((day, index) =>
      values[index] === null
        ? `${fullDayName(day.date)}: no calories logged`
        : `${fullDayName(day.date)}: ${formatTotal(values[index], 'kcal')} kcal`,
    )
    .join('; ')
  return (
    <section className="week-glance" aria-labelledby="week-glance-heading">
      <div className="week-glance__heading">
        <h2 id="week-glance-heading">This week</h2>
        <Link to={ROUTES.TRENDS}>
          Trends <AppIcon name="chevronRight" size={15} />
        </Link>
      </div>
      <p className="week-glance__average">
        {Number.isFinite(averages.calories) ? (
          <>
            <strong>{formatNumber(Math.round(averages.calories))}</strong> kcal a day on average
          </>
        ) : (
          'No calories logged yet this week'
        )}
      </p>
      <div className="week-glance__plot">
        <p className="sr-only">{spoken}.</p>
        {hasTarget && (
          <span
            className="week-glance__target"
            style={{ bottom: height(target) }}
            aria-hidden="true"
          />
        )}
        <ol className="week-glance__bars" aria-hidden="true">
          {days.map((day, index) => (
            <li key={day.date} className={dayClass(day.date, date, today)}>
              {values[index] !== null && (
                <span
                  className="week-glance__bar"
                  style={{ height: height(values[index]), '--i': index }}
                />
              )}
            </li>
          ))}
        </ol>
      </div>
      <ol className="week-glance__days" aria-hidden="true">
        {days.map((day) => (
          <li key={day.date} className={dayClass(day.date, date, today)}>
            {weekdayInitial(day.date)}
          </li>
        ))}
      </ol>
      <p className="week-glance__note">
        {loggedDays === 1 ? '1 day logged' : `${loggedDays} days logged`}
        {hasTarget && <> · dashed line is your {formatNumber(target)} kcal target</>}
      </p>
    </section>
  )
}
