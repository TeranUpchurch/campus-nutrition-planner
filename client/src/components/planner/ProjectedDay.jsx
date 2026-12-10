import { formatAmount, formatTotal } from '@/data/foodLog'
import { PLAN_STATS, knownTotal, partlyKnown } from '@/data/plannerView'

const showTotal = (summary, stat) => {
  const total = knownTotal(summary, stat.id)
  return total === null ? '—' : formatTotal(total, stat.unit)
}

/** Logged plus remaining planned foods, against the day's goals. */
export default function ProjectedDay({ projection, goals }) {
  return (
    <div className="planner__projection">
      <div className="planner__projection-heading">
        <h3>Your projected day</h3>
        <span>Logged + remaining planned foods</span>
      </div>
      <dl>
        {PLAN_STATS.map((stat) => (
          <div key={stat.id}>
            <dt>{stat.label}</dt>
            <dd>
              {showTotal(projection.projected, stat)} <small>{stat.unit}</small>
            </dd>
            <span>
              of {formatAmount(goals[stat.id])} {stat.unit}
            </span>
            <span>
              {showTotal(projection.consumed, stat)} logged
              {partlyKnown(projection.consumed, stat.id) ? ' (known)' : ''}
            </span>
          </div>
        ))}
      </dl>
      <p className="planner__hint">
        Known nutrition only; missing values are excluded. Your daily intake changes only when you
        log food.
      </p>
    </div>
  )
}
