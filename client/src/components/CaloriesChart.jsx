import { useState } from 'react'
import { formatTotal } from '@shared/foodLog'
import { fullDayName, weekdayInitial } from '@/data/logDay'
import { niceMaximum } from '@/data/trends'
import { formatNumber } from '@shared/locale'
import './CaloriesChart.css'

/**
 * Calories per day as bars, with the calorie target as a dashed line (plan task
 * M6). One series, so no legend: the heading names it. Days with no food have
 * no bar (a gap, not a zero). Hovering or tapping a day shows its amount; the
 * same numbers are in the table below the chart, which is what screen readers use.
 */
export default function CaloriesChart({ days, target, summary }) {
  const [active, setActive] = useState(null)
  const values = days.map((day) => (day.knownCounts.calories ? day.totals.calories : null))
  const top = niceMaximum(Math.max(0, ...values.filter((value) => value !== null), target ?? 0))
  const percent = (value) => `${Math.min(100, (value / top) * 100)}%`
  const labelEvery = days.length > 7 ? 7 : 1
  const shown = active === null ? null : days[active]
  const hasTarget = Number.isFinite(target) && target > 0
  return (
    <figure className="calories-chart">
      {hasTarget && (
        <p className="calories-chart__key">
          <span aria-hidden="true" />
          {`Target ${formatNumber(target)} kcal`}
        </p>
      )}
      <div
        className="calories-chart__plot"
        role="img"
        aria-label={summary}
        onPointerLeave={() => setActive(null)}
      >
        <div className="calories-chart__grid" aria-hidden="true">
          {[1, 0.5, 0].map((step) => (
            <span key={step} style={{ bottom: `${step * 100}%` }}>
              {formatNumber(top * step)}
            </span>
          ))}
        </div>
        {hasTarget && (
          <div
            className="calories-chart__target"
            style={{ bottom: percent(target) }}
            aria-hidden="true"
          />
        )}
        <ol className="calories-chart__bars" aria-hidden="true">
          {days.map((day, index) => (
            <li
              key={day.date}
              className={index === active ? 'is-active' : undefined}
              onPointerEnter={() => setActive(index)}
              onPointerDown={() => setActive(index)}
            >
              {values[index] !== null && (
                <span className="calories-chart__bar" style={{ height: percent(values[index]) }} />
              )}
            </li>
          ))}
        </ol>
        {shown && (
          <div
            className="calories-chart__tooltip"
            // Kept inside the chart at the first and last days.
            style={{
              left: `clamp(80px, ${((active + 0.5) / days.length) * 100}%, calc(100% - 80px))`,
            }}
            aria-hidden="true"
          >
            <strong>{fullDayName(shown.date)}</strong>
            <span>
              {values[active] === null
                ? shown.count
                  ? 'Calories not listed'
                  : 'No food logged'
                : `${formatTotal(values[active], 'kcal')} kcal`}
            </span>
          </div>
        )}
      </div>
      <ol className="calories-chart__axis" aria-hidden="true">
        {days.map((day, index) => (
          <li
            key={day.date}
            className={
              labelEvery > 1 && (days.length - 1 - index) % (labelEvery * 2) !== 0
                ? 'is-minor'
                : undefined
            }
          >
            {(days.length - 1 - index) % labelEvery === 0
              ? labelEvery === 1
                ? weekdayInitial(day.date)
                : `${Number(day.date.slice(5, 7))}/${Number(day.date.slice(8))}`
              : ''}
          </li>
        ))}
      </ol>
    </figure>
  )
}
