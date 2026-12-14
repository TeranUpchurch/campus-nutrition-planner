import { useState } from 'react'
import { Link } from 'react-router-dom'
import AppIcon from '@/components/AppIcon'
import { PORTIONS, mealIsLogged, mealServiceEnd, optionTotals } from '@/data/planning'
import { PLAN_STATS, mealStatusLabel, reviewPortions } from '@/data/plannerView'
import { formatTotal } from '@shared/foodLog'
import { mealTimeLabel } from '@/data/mealTimes'
import { ROUTES } from '@/utils/navigation'
import MealReviewForm from './MealReviewForm'

/** One planned meal: its foods, nutrition, details, and swap / keep / log actions. */
export default function PlannedMeal({ meal, planner, minute }) {
  const [review, setReview] = useState(false)
  const logged = mealIsLogged(planner.plan, meal, planner.entries)
  const expired = mealServiceEnd(meal) <= minute
  const disabled = planner.busyForDay || planner.needsReview || logged || expired
  const nutrition = optionTotals(meal.foods)
  const dateIsFuture = planner.isFuture
  const beginReview = () => setReview(true)
  return (
    <article className={'planner-meal' + (logged ? ' planner-meal--logged' : '')}>
      <div className="planner-meal__heading">
        <div>
          <p className="planner__eyebrow">
            {mealStatusLabel({ logged, expired, timingConflict: meal.timingConflict })}
          </p>
          <h3>{meal.name}</h3>
        </div>
        <span className="planner-meal__time">
          <AppIcon name="schedule" size={15} />
          {mealTimeLabel(meal)}
        </span>
      </div>
      <p className="planner-meal__location">
        {planner.plan.menu.cafe.name} · Service: {meal.hours}
      </p>
      {meal.timingConflict && !expired && !logged && (
        <p className="planner__notice" role="status">
          {meal.timingStatus === 'short'
            ? 'Only a shorter eating window is free. The times shown exclude your schedule conflicts.'
            : 'No free eating time remains during service. This proposed meal conflicts with your schedule.'}{' '}
          Review your <Link to={ROUTES.SCHEDULE}>schedule</Link> or meal timing settings before you
          go.
        </p>
      )}
      <ul className="planner-meal__foods">
        {meal.foods.map(({ candidateId, food, servings }, index) => (
          <li key={candidateId}>
            <div>
              <strong>{food.name}</strong>
              <span>
                {food.dining.station} · One serving: {food.serving}
              </span>
            </div>
            <label>
              <span className="planner__sr-only">Planned servings of {food.name}</span>
              <select
                value={servings}
                disabled={disabled || review}
                onChange={(event) => planner.setPortion(meal.id, index, Number(event.target.value))}
              >
                {(food.dining.publishedNutrition.some((row) => row.id === 'servingSize')
                  ? PORTIONS
                  : [1]
                ).map((amount) => (
                  <option key={amount} value={amount}>
                    {amount} ×
                  </option>
                ))}
              </select>
            </label>
          </li>
        ))}
      </ul>
      <div className="planner-meal__nutrition" aria-label={'Known nutrition for ' + meal.name}>
        {PLAN_STATS.map((stat) => (
          <span key={stat.id}>
            {nutrition.knownCounts[stat.id]
              ? formatTotal(nutrition.totals[stat.id], stat.unit)
              : '—'}{' '}
            {stat.unit}
            {stat.id === 'protein'
              ? ' protein'
              : stat.id === 'carbs'
                ? ' carbs'
                : stat.id === 'fat'
                  ? ' fat'
                  : ''}
          </span>
        ))}
      </div>
      <p className="planner-meal__reason">{meal.reason}</p>
      <details className="planner-meal__details">
        <summary>Ingredients, labels &amp; published nutrition</summary>
        {meal.foods.map(({ food, candidateId }) => (
          <div key={candidateId}>
            <h4>{food.name}</h4>
            <p>{food.ingredients || 'Ingredients not published.'}</p>
            <p>Published labels: {food.dining.labels.join(', ') || 'None listed'}</p>
            <dl>
              {food.dining.publishedNutrition.map((row) => (
                <div key={row.id}>
                  <dt>{row.label}</dt>
                  <dd>
                    {row.value} {row.unit}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </details>
      <div className="planner-meal__actions">
        {/* Most students eat what was planned, so that is one tap (with Undo in the
            toast); the review form is for when they ate something different. */}
        <button
          type="button"
          className="planner__primary"
          disabled={disabled || review || dateIsFuture}
          onClick={() => planner.logMeal(meal, reviewPortions(meal))}
        >
          <AppIcon name={logged ? 'log' : 'plus'} size={16} />
          {logged ? 'Meal logged' : dateIsFuture ? 'Log on this date' : 'Log as planned'}
        </button>
        {!logged && !dateIsFuture && (
          <button
            type="button"
            className="planner__secondary"
            disabled={disabled || review}
            onClick={beginReview}
          >
            Log with changes
          </button>
        )}
        <button
          type="button"
          className="planner__secondary"
          onClick={() => planner.swap(meal.id)}
          disabled={disabled || meal.kept || !meal.alternatives.length || review}
        >
          Swap meal
        </button>
        <button
          type="button"
          className="planner__keep"
          aria-pressed={meal.kept}
          disabled={disabled || review}
          onClick={() => planner.toggleKeep(meal.id)}
        >
          {meal.kept ? 'Keeping this meal' : 'Keep this meal'}
        </button>
      </div>
      {expired && !logged && (
        <p className="planner__hint">
          Update your plan for upcoming meals. You can still log what you ate in{' '}
          <Link to={ROUTES.LOG}>Log Food</Link>.
        </p>
      )}
      {review && !logged && (
        <MealReviewForm
          meal={meal}
          disabled={disabled}
          onLog={(portions) => planner.logMeal(meal, portions)}
          onClose={() => setReview(false)}
        />
      )}
    </article>
  )
}
