import { formatAmount, formatTotal } from '@shared/foodLog'
import { PLAN_STATS, knownTotal, partlyKnown } from '@/data/plannerView'

const showTotal = (summary, stat) => {
  const total = knownTotal(summary, stat.id)
  return total === null ? '—' : formatTotal(total, stat.unit)
}

/** Share of the goal, 0 to 1; 0 when either number is unknown. */
const shareOf = (summary, stat, goal) => {
  const total = knownTotal(summary, stat.id)
  return total === null || !(goal > 0) ? 0 : Math.min(1, Math.max(0, total / goal))
}

/**
 * Logged plus remaining planned foods, against the day's goals. Each figure has
 * a bar: solid for what's logged, hatched for what the plan adds (the texture
 * keeps the two apart without relying on colour; phase E).
 */
export default function ProjectedDay({ projection, goals }) {
  return (
    <div className="planner__projection">
      <div className="planner__projection-heading">
        <h3>Your projected day</h3>
        <span>Logged + remaining planned foods</span>
        <ul className="planner__legend" aria-hidden="true">
          <li>
            <i className="planner__swatch planner__swatch--logged" />
            Logged
          </li>
          <li>
            <i className="planner__swatch planner__swatch--planned" />
            Planned
          </li>
        </ul>
      </div>
      <dl>
        {PLAN_STATS.map((stat) => {
          const logged = shareOf(projection.consumed, stat, goals[stat.id])
          const planned = Math.max(0, shareOf(projection.projected, stat, goals[stat.id]) - logged)
          return (
            <div key={stat.id}>
              <dt>{stat.label}</dt>
              <dd>
                {showTotal(projection.projected, stat)} <small>{stat.unit}</small>
              </dd>
              {/* A description list allows only dt and dd in each group, so the bar
                  and notes are a second dd for the same term. */}
              <dd className="planner__projection-detail">
                <div className="planner__bar" aria-hidden="true">
                  <span className="planner__bar-logged" style={{ width: `${logged * 100}%` }} />
                  <span className="planner__bar-planned" style={{ width: `${planned * 100}%` }} />
                </div>
                <span>
                  of {formatAmount(goals[stat.id])} {stat.unit}
                </span>
                <span>
                  {showTotal(projection.consumed, stat)} logged
                  {partlyKnown(projection.consumed, stat.id) ? ' (known)' : ''}
                </span>
              </dd>
            </div>
          )
        })}
      </dl>
      <p className="planner__hint">
        Known nutrition only; missing values are excluded. Your daily intake changes only when you
        log food.
      </p>
    </div>
  )
}
