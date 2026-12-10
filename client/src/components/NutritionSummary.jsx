import AppIcon from '@/components/AppIcon'
import { formatTotal } from '@/data/foodLog'
import { getProgressFraction } from '@/data/nutrients'
import { formatNumber } from '@/utils/format'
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
 *  it never turns it red (the app never scolds). */
function CaloriesHero({ item }) {
  const fraction = item.known ? getProgressFraction(item.value, item.goal) : 0
  const percent = percentOf(item)
  return (
    <article className="nutrition-summary__hero" aria-label={`${item.label} overview`}>
      <div className="nutrition-summary__ring" aria-hidden="true">
        <svg className="nutrition-summary__ring-svg" viewBox="0 0 120 120">
          <circle className="nutrition-summary__ring-track" cx="60" cy="60" r={RING_RADIUS} />
          <circle
            className="nutrition-summary__ring-fill"
            cx="60"
            cy="60"
            r={RING_RADIUS}
            strokeDasharray={RING_LENGTH}
            strokeDashoffset={RING_LENGTH * (1 - fraction)}
          />
        </svg>
        <AppIcon name="flame" size={22} />
      </div>
      <div className="nutrition-summary__hero-text">
        <h2>{item.label}</h2>
        <p className="nutrition-summary__hero-value">
          {item.known ? formatValue(item, item.value) : '—'}
          <span>{item.unit}</span>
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
export default function NutritionSummary({ items, label, as: Tag = 'section' }) {
  const calories = items.find((item) => item.id === 'calories')
  const macros = items.filter((item) => item.id !== 'calories')
  return (
    <Tag className="dashboard__stats nutrition-summary" aria-label={label}>
      {calories && <CaloriesHero item={calories} />}
      <div className="nutrition-summary__macros">
        {macros.map((item) => (
          <MacroStat key={item.id} item={item} />
        ))}
      </div>
    </Tag>
  )
}
