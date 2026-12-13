import AppIcon from '@/components/AppIcon'
import { formatCalories, servingText } from '@shared/foodLog'
import { savedItemCalories } from '@shared/savedFoods'
import { formatNumber } from '@shared/locale'

/**
 * Saved meals and starred foods (plan task M7), shown above recent foods once
 * there are any. "Log to <meal>" adds every food to the day and meal chosen
 * above in one tap, with Undo in the toast.
 */
export default function SavedFoods({ items, mealName, onLog, onRemove }) {
  if (!items.length) return null
  return (
    <section className="log-food__recent log-food__saved" aria-labelledby="saved-foods-heading">
      <h2 id="saved-foods-heading">{'Saved meals and favorites'}</h2>
      <p className="log-food__hint">
        {mealName
          ? `Log a whole saved meal or a starred food to ${mealName.toLowerCase()} in one tap.`
          : 'Choose a meal above, then log a saved meal or starred food in one tap.'}
      </p>
      <ul className="log-food__recent-list">
        {items.map((item) => {
          const calories = savedItemCalories(item)
          const food = item.foods[0]
          return (
            <li key={item.id}>
              <div>
                <h3>
                  {item.kind === 'food' && (
                    <AppIcon name="star" size={14} className="log-food__saved-star" />
                  )}
                  {item.name}
                </h3>
                <p>
                  {item.kind === 'meal'
                    ? item.foods.length === 1
                      ? `${formatNumber(item.foods.length)} food`
                      : `${formatNumber(item.foods.length)} foods`
                    : servingText(food.servings, food.serving)}
                  {calories !== null && ` · ${formatCalories(calories)} kcal`}
                </p>
              </div>
              <div className="log-food__recent-actions">
                <button
                  className="log-food__quick-log"
                  type="button"
                  onClick={() => onLog(item)}
                  disabled={!mealName}
                >
                  <AppIcon name="plus" size={14} />
                  {mealName ? `Log to ${mealName}` : 'Log'}
                  <span className="log-food__sr-only"> ({item.name})</span>
                </button>
                <button
                  className="log-food__secondary"
                  type="button"
                  onClick={() => onRemove(item)}
                >
                  {'Remove'}
                  <span className="log-food__sr-only"> ({item.name})</span>
                </button>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
