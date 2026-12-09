import { getProgressFraction } from '@/data/nutrients'
import NutrientProgressRow from '@/components/NutrientProgressRow'
import './NutritionSummary.css'
import { formatNumber } from '@/utils/format'

function NutritionSummary({ items = [] }) {
  const calories = items.find((item) => item.id === 'calories')
  const macros = items.filter((item) => item.id !== 'calories')
  const fraction = calories ? getProgressFraction(calories.value, calories.goal) : 0
  return (
    <div className="nutrition">
      {calories && (
        <div className="nutrition__energy">
          <div
            className="nutrition__ring"
            style={{ '--ring-progress': `${fraction * 100}%` }}
            role="img"
            aria-label={
              calories.known === false
                ? 'Calories not known for the logged foods'
                : `Calories: ${calories.value} of ${calories.goal} kcal`
            }
          >
            <div>
              <strong>{calories.known === false ? '—' : formatNumber(calories.value)}</strong>
              <span>{calories.known === false ? 'not known' : 'kcal logged'}</span>
            </div>
          </div>
          <div className="nutrition__goal">
            <span>Daily target</span>
            <strong>
              {formatNumber(calories.goal)} <small>kcal</small>
            </strong>
            <p>
              {calories.known === false
                ? 'Nutrition not listed'
                : `${Math.round(fraction * 100)}% of daily target`}
            </p>
            <span className="nutrition__goal-note">Targets adjust to your profile</span>
          </div>
        </div>
      )}
      <ul className="nutrition__list">
        {macros.map((item) => (
          <li key={item.id} className="nutrition__row">
            <NutrientProgressRow {...item} />
          </li>
        ))}
      </ul>
    </div>
  )
}

export default NutritionSummary
