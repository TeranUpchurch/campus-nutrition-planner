import { Link } from 'react-router-dom'
import AppIcon from '@/components/AppIcon'
import { ROUTES } from '@/utils/navigation'
import { formatCalories } from '@shared/foodLog'
import './MealCard.css'

const MEAL_ICONS = { breakfast: 'sun', lunch: 'dining', dinner: 'moon', snacks: 'apple' }

/**
 * One meal's foods and, once something is logged, its calories. Each food opens
 * Log Food to change it (a wrong portion is fixed where it is seen); Add opens
 * Log Food on that meal (and `date`, when not today).
 */
function MealCard({ meal, date, calories }) {
  return (
    <article className={`meal-card meal-card--${meal.id}`}>
      <span className="meal-card__icon">
        <AppIcon name={MEAL_ICONS[meal.id]} size={24} />
      </span>
      <div className="meal-card__body">
        <h3 className="meal-card__title">
          {meal.name}
          {meal.foods.length > 0 && Number.isFinite(calories) && (
            <span className="meal-card__kcal">{formatCalories(calories)} kcal</span>
          )}
        </h3>
        <ul className="meal-card__foods">
          {meal.foods.map((food) => (
            <li key={food.id}>
              <Link
                to={`${ROUTES.LOG}?edit=${encodeURIComponent(food.id)}`}
                className="meal-card__food"
                aria-label={`Edit ${food.label}`}
              >
                {food.label}
              </Link>
            </li>
          ))}
          {!meal.foods.length && <li className="meal-card__empty">No foods logged yet</li>}
        </ul>
      </div>
      <Link
        to={`${ROUTES.LOG}?meal=${meal.id}${date ? `&date=${date}` : ''}`}
        className="meal-card__add-btn"
        aria-label={`Add food to ${meal.name}`}
      >
        <AppIcon name="plus" size={16} />
        <span className="meal-card__add-label">Add</span>
      </Link>
    </article>
  )
}

export default MealCard
