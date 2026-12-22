import { useState } from 'react'
import { fullDayName } from '@/data/logDay'
import { displayWeight } from '@shared/weight'
import './WeightChart.css'

const toUnit = (kg, unit) => Number(displayWeight(kg, unit).replace(/,/g, ''))

/**
 * Weights as dots and their smoothed trend as a line. Neutral
 * on purpose: one accent colour, no colour for up or down, no goal line. Two
 * series, so a legend names them. Hovering or tapping a day shows its numbers;
 * the table below the chart has the same numbers for screen readers.
 */
export default function WeightChart({ points, unit, summary }) {
  const [active, setActive] = useState(null)
  const values = points.flatMap((point) =>
    [point.kg, point.trend].filter((kg) => kg !== null && kg !== undefined),
  )
  const low = Math.floor(Math.min(...values.map((kg) => toUnit(kg, unit))) - 1)
  const high = Math.ceil(Math.max(...values.map((kg) => toUnit(kg, unit))) + 1)
  const y = (kg) => ((toUnit(kg, unit) - low) / (high - low)) * 100
  const x = (index) => ((index + 0.5) / points.length) * 100
  const trend = points
    .map((point, index) => (point.trend === null ? null : `${x(index)},${100 - y(point.trend)}`))
    .filter(Boolean)
    .join(' ')
  const shown = active === null ? null : points[active]
  const labelEvery = points.length > 31 ? 14 : 7
  return (
    <figure className="weight-chart">
      <ul className="weight-chart__legend">
        <li>
          <span className="weight-chart__key weight-chart__key--dot" aria-hidden="true" />
          {'Logged weight'}
        </li>
        <li>
          <span className="weight-chart__key weight-chart__key--line" aria-hidden="true" />
          {'Trend'}
        </li>
      </ul>
      <div
        className="weight-chart__plot"
        role="img"
        aria-label={summary}
        onPointerLeave={() => setActive(null)}
      >
        <div className="weight-chart__grid" aria-hidden="true">
          {[1, 0.5, 0].map((step) => (
            <span key={step} style={{ bottom: `${step * 100}%` }}>
              {Math.round((low + (high - low) * step) * 10) / 10}
            </span>
          ))}
        </div>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <polyline points={trend} vectorEffect="non-scaling-stroke" />
        </svg>
        <ol className="weight-chart__days" aria-hidden="true">
          {points.map((point, index) => (
            <li
              key={point.date}
              className={index === active ? 'is-active' : undefined}
              onPointerEnter={() => setActive(index)}
              onPointerDown={() => setActive(index)}
            >
              {point.kg !== undefined && (
                <span className="weight-chart__dot" style={{ bottom: `${y(point.kg)}%` }} />
              )}
            </li>
          ))}
        </ol>
        {shown && (
          <div
            className="weight-chart__tooltip"
            style={{ left: `clamp(80px, ${x(active)}%, calc(100% - 80px))` }}
            aria-hidden="true"
          >
            <strong>{fullDayName(shown.date)}</strong>
            {shown.kg !== undefined && (
              <span>{`Logged: ${displayWeight(shown.kg, unit)} ${unit}`}</span>
            )}
            {shown.trend !== null && (
              <span>{`Trend: ${displayWeight(shown.trend, unit)} ${unit}`}</span>
            )}
          </div>
        )}
      </div>
      <ol className="weight-chart__axis" aria-hidden="true">
        {points.map((point, index) => (
          <li
            key={point.date}
            className={
              (points.length - 1 - index) % (labelEvery * 2) === 0 ? undefined : 'is-minor'
            }
          >
            {(points.length - 1 - index) % labelEvery === 0
              ? `${Number(point.date.slice(5, 7))}/${Number(point.date.slice(8))}`
              : ''}
          </li>
        ))}
      </ol>
    </figure>
  )
}
