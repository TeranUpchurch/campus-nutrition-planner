import { getProgressFraction } from '@/data/nutrients'
import NutrientProgressRow from '@/components/NutrientProgressRow'
import './NutritionSummary.css'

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
              <strong>
                {calories.known === false
                  ? '—'
                  : calories.value.toLocaleString(undefined, { maximumFractionDigits: 2 })}
              </strong>
              <span>{calories.known === false ? 'not known' : 'kcal logged'}</span>
            </div>
          </div>
          <div className="nutrition__goal">
            <span>Daily target</span>
            <strong>
              {calories.goal?.toLocaleString() ?? '-'} <small>kcal</small>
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
      <dl className="nutrition__list">
        {macros.map((item) => (
          <div key={item.id} className="nutrition__row">
            <NutrientProgressRow {...item} />
          </div>
        ))}
      </dl>
    </div>
  )
}

export default NutritionSummary
