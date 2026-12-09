import AppIcon from '@/components/AppIcon'
import { formatAmount } from '@/data/foodLog'
import { getProgressFraction } from '@/data/nutrients'
import { formatNumber } from '@/utils/format'
import './NutritionStat.css'

const STAT_ICONS = { calories: 'flame', protein: 'protein', carbs: 'grain', fat: 'drop' }

/** A calorie or macro card: the amount, its target and a meter (Dashboard, report). */
export default function NutritionStat({ item }) {
  const fraction = getProgressFraction(item.value, item.goal)
  const percent =
    item.known && Number.isFinite(item.goal) && item.goal > 0
      ? Math.round((item.value / item.goal) * 100)
      : null
  return (
    <article
      className={`dashboard__stat dashboard__stat--${item.id}`}
      aria-label={`${item.label} overview`}
    >
      <div className="dashboard__stat-heading">
        <span className="dashboard__stat-icon">
          <AppIcon name={STAT_ICONS[item.id]} size={19} />
        </span>
        <h2>{item.label}</h2>
      </div>
      <p className="dashboard__stat-value">
        {item.known ? formatAmount(item.value) : '—'}
        <span>{item.unit}</span>
      </p>
      <div className="dashboard__stat-footer">
        <span>
          of {formatNumber(item.goal)} {item.unit}
        </span>
        {percent !== null && <span className="dashboard__stat-percent">{percent}%</span>}
      </div>
      <div className="dashboard__stat-meter" aria-hidden="true">
        <span style={{ width: `${fraction * 100}%` }} />
      </div>
    </article>
  )
}
