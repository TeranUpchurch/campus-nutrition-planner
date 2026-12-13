import { useId } from 'react'
import AppIcon from '@/components/AppIcon'
import useCountUp from '@/hooks/useCountUp'
import { formatTotal } from '@shared/foodLog'
import { getProgressFraction } from '@shared/nutrients'
import { formatNumber } from '@shared/locale'
import './NutritionSummary.css'

const RING_RADIUS = 52
const RING_LENGTH = 2 * Math.PI * RING_RADIUS

const formatValue = (item, value) => formatTotal(value, item.unit)

function percentOf(item) {
  return item.known && Number.isFinite(item.goal) && item.goal > 0
    ? Math.round((item.value / item.goal) * 100)
    : null
}

/** Calories as the headline with a ring; meeting the target fills it, going past
 *  it never turns it red (the app never scolds). With `remaining`, the ring's
 *  centre shows what is left of the day's goal, the number leading trackers
 *  lead with (docs/REDESIGN_PLAN.md, phase B). */
function CaloriesHero({ item, remaining }) {
  const fraction = item.known ? getProgressFraction(item.value, item.goal) : 0
  const percent = percentOf(item)
  const hasGoal = item.known && Number.isFinite(item.goal) && item.goal > 0
  const left = hasGoal ? Math.round(item.goal - item.value) : null
  const showLeft = remaining && left !== null
  // The centre number glides to its new value; the ring itself animates in CSS.
  const shownLeft = useCountUp(left > 0 ? left : null)
  const gradientId = useId()
  return (
    <article className="nutrition-summary__hero" aria-label={`${item.label} overview`}>
      <div className="nutrition-summary__ring" aria-hidden="true">
        <svg className="nutrition-summary__ring-svg" viewBox="0 0 120 120">
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" className="nutrition-summary__ring-stop-from" />
              <stop offset="100%" className="nutrition-summary__ring-stop-to" />
            </linearGradient>
          </defs>
          <circle className="nutrition-summary__ring-track" cx="60" cy="60" r={RING_RADIUS} />
          <circle
            className="nutrition-summary__ring-fill"
            cx="60"
            cy="60"
            r={RING_RADIUS}
            stroke={`url(#${gradientId})`}
            strokeDasharray={RING_LENGTH}
            style={{
              '--ring-length': RING_LENGTH,
              strokeDashoffset: RING_LENGTH * (1 - fraction),
              opacity: fraction > 0 ? 1 : 0,
            }}
          />
        </svg>
        {showLeft ? (
          <span className="nutrition-summary__ring-center">
            {left > 0 ? (
              <>
                <strong>{formatNumber(Math.round(shownLeft ?? left))}</strong>
                <span>{item.unit} left</span>
              </>
            ) : (
              <>
                <AppIcon name="check" size={22} />
                <span>Goal reached</span>
              </>
            )}
          </span>
        ) : (
          <AppIcon name="flame" size={22} />
        )}
      </div>
      <div className="nutrition-summary__hero-text">
        <h2>{item.label}</h2>
        {showLeft && (
          <p className="sr-only">
            {left > 0 ? `${formatNumber(left)} ${item.unit} left of your goal.` : 'Goal reached.'}
          </p>
        )}
        <p className="nutrition-summary__hero-value">
          {item.known ? formatValue(item, item.value) : '—'}
          <span>{remaining ? `${item.unit} eaten` : item.unit}</span>
        </p>
        <p className="nutrition-summary__hero-goal">
          of {formatNumber(item.goal)} {item.unit}
          {percent !== null && <span className="nutrition-summary__percent">{percent}%</span>}
        </p>
      </div>
    </article>
  )
}

function MacroStat({ item }) {
  const fraction = item.known ? getProgressFraction(item.value, item.goal) : 0
  const percent = percentOf(item)
  return (
    <article
      className={`nutrition-summary__macro nutrition-summary__macro--${item.id}`}
      aria-label={`${item.label} overview`}
    >
      <h2>{item.label}</h2>
      <p className="nutrition-summary__macro-value">
        {item.known ? formatValue(item, item.value) : '—'}
        <span> {item.unit}</span>
      </p>
      <div className="nutrition-summary__bar" aria-hidden="true">
        <span style={{ width: `${fraction * 100}%` }} />
      </div>
      <p className="nutrition-summary__macro-goal">
        of {formatNumber(item.goal)} {item.unit}
        {percent !== null && <span> · {percent}%</span>}
      </p>
    </article>
  )
}

/**
 * Calories and the three macros as one card: calories lead with a ring, macros
 * follow as bars (the summary pattern of leading trackers; UX plan U27).
 * Shared by the Dashboard (today) and Trends (daily averages).
 */
export default function NutritionSummary({ items, label, as: Tag = 'section', remaining = false }) {
  const calories = items.find((item) => item.id === 'calories')
  const macros = items.filter((item) => item.id !== 'calories')
  return (
    <Tag
      className={`dashboard__stats nutrition-summary${remaining ? ' nutrition-summary--remaining' : ''}`}
      aria-label={label}
    >
      {/* The card is a size container: it stacks when its own column is narrow,
          whatever the screen (phase B). */}
      <div className="nutrition-summary__inner">
        {calories && <CaloriesHero item={calories} remaining={remaining} />}
        <div className="nutrition-summary__macros">
          {macros.map((item) => (
            <MacroStat key={item.id} item={item} />
          ))}
        </div>
      </div>
    </Tag>
  )
}
