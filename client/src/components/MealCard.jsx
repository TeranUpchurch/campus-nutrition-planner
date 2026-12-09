import { Link } from 'react-router-dom'
import AppIcon from '@/components/AppIcon'
import { ROUTES } from '@/utils/navigation'
import './MealCard.css'

const MEAL_ICONS = { breakfast: 'sun', lunch: 'dining', dinner: 'moon', snacks: 'apple' }

/** One meal's foods; Add opens Log Food on that meal (and `date`, when not today). */
function MealCard({ meal, date }) {
  return (
    <article className={`meal-card meal-card--${meal.id}`}>
      <span className="meal-card__icon">
        <AppIcon name={MEAL_ICONS[meal.id]} size={24} />
      </span>
      <div className="meal-card__body">
        <h3 className="meal-card__title">{meal.name}</h3>
        <ul className="meal-card__foods">
          {meal.foods.map((food, index) => (
            <li key={index}>{food}</li>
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
