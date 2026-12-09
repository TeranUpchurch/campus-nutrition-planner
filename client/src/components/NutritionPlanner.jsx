import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import AppIcon from '@/components/AppIcon'
import {
  campusMinute,
  optionTotals,
  PORTIONS,
  projectedNutrition,
  mealIsLogged,
  mealServiceEnd,
} from '@/data/planning'
import { formatAmount } from '@/data/foodLog'
import { DINING_SCHOOLS, formatDiningDate } from '@/data/dining'
import { ROUTES } from '@/utils/navigation'
import { mealTimeLabel } from '@/data/mealTimes'
import PlannerSettings from './PlannerSettings'
import WeeklyMealPlan from './WeeklyMealPlan'
import './NutritionPlanner.css'

const STATS = [
  { id: 'calories', label: 'Calories', unit: 'kcal' },
  { id: 'protein', label: 'Protein', unit: 'g' },
  { id: 'carbs', label: 'Carbs', unit: 'g' },
  { id: 'fat', label: 'Fat', unit: 'g' },
]

function PlannedMeal({ meal, planner, minute }) {
  const [review, setReview] = useState(false)
  const [portions, setPortions] = useState([])
  const logged = mealIsLogged(planner.plan, meal, planner.entries)
  const expired = mealServiceEnd(meal) <= minute
  const disabled = planner.busyForDay || planner.needsReview || logged || expired
  const nutrition = optionTotals(meal.foods)
  const dateIsFuture = planner.isFuture
  const beginReview = () => {
    setPortions(meal.foods.map((food) => ({ included: true, servings: String(food.servings) })))
    setReview(true)
  }
  const changeReview = (index, change) =>
    setPortions((current) =>
      current.map((item, position) => (position === index ? { ...item, ...change } : item)),
    )
  return (
    <article className={'planner-meal' + (logged ? ' planner-meal--logged' : '')}>
      <div className="planner-meal__heading">
        <div>
          <p className="planner__eyebrow">
            {logged
              ? 'Food logged'
              : expired
                ? 'Service window passed'
                : meal.timingConflict
                  ? 'Choose an eating time'
                  : 'Suggested meal'}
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
        {STATS.map((stat) => (
          <span key={stat.id}>
            {nutrition.knownCounts[stat.id] ? formatAmount(nutrition.totals[stat.id]) : '—'}{' '}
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
        <button
          type="button"
          className="planner__primary"
          disabled={disabled || review || dateIsFuture}
          onClick={beginReview}
        >
          <AppIcon name={logged ? 'log' : 'plus'} size={16} />
          {logged ? 'Meal logged' : dateIsFuture ? 'Log on this date' : 'Review & log'}
        </button>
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
        <form
          className="planner-meal__review"
          onSubmit={(event) => {
            event.preventDefault()
            if (planner.logMeal(meal, portions)) setReview(false)
          }}
        >
          <h4>What did you actually eat?</h4>
          <p className="planner__hint">
            Select the foods you ate and adjust your actual portions before saving.
          </p>
          {meal.foods.map(({ food, candidateId }, index) => (
            <div className="planner-meal__review-food" key={candidateId}>
              <label>
                <input
                  type="checkbox"
                  checked={portions[index]?.included ?? false}
                  onChange={(event) => changeReview(index, { included: event.target.checked })}
                />
                {food.name}
              </label>
              <label>
                <span className="planner__sr-only">Servings eaten of {food.name}</span>
                <input
                  type="number"
                  min="0.01"
                  max="1000"
                  step="any"
                  required
                  disabled={!portions[index]?.included}
                  value={portions[index]?.servings ?? ''}
                  onChange={(event) => changeReview(index, { servings: event.target.value })}
                />
              </label>
            </div>
          ))}
          <div className="planner-meal__actions">
            <button className="planner__primary" type="submit" disabled={disabled}>
              Save eaten foods
            </button>
            <button className="planner__secondary" type="button" onClick={() => setReview(false)}>
              Cancel
            </button>
          </div>
        </form>
      )}
    </article>
  )
}

function DailyMealPlan({ date, today, planner }) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000)
    return () => clearInterval(timer)
  }, [])
  const minute =
    date > today
      ? 0
      : date < today
        ? 1440
        : campusMinute(now, planner.plan?.menu.timezone || planner.timezone)
  const projection = planner.plan ? projectedNutrition(planner.plan, planner.entries, minute) : null
  return (
    <section className="planner" aria-labelledby="planner-heading" aria-busy={planner.busyForDay}>
      <div className="planner__heading">
        <div>
          <p className="planner__eyebrow">Dining hall first</p>
          <h2 id="planner-heading">Your dining plan</h2>
          <p>Real campus foods, planned around your goals and your day.</p>
        </div>
        <div className="planner-meal__actions">
          <button
            type="button"
            className="planner__primary"
            disabled={planner.busy || !planner.ready}
            onClick={planner.generate}
          >
            <AppIcon name="dining" size={18} />
            {planner.busyForDay ? 'Updating this day…' : 'Refresh this day'}
          </button>
          {planner.busy && (
            <button type="button" className="planner__secondary" onClick={planner.cancel}>
              Stop
            </button>
          )}
        </div>
      </div>
      {date !== today && (
        <p className="planner__notice">
          {formatDiningDate(date)} · Future meals are suggestions; you can log them on that date.
        </p>
      )}
      <PlannerSettings planner={planner} />
      {!planner.ready && (
        <p className="planner__notice">
          Complete your <Link to={ROUTES.PROFILE}>nutrition profile</Link> and check your{' '}
          <Link to={ROUTES.SCHEDULE}>schedule</Link> to create a personalized plan.
        </p>
      )}
      {planner.warning && (
        <p className="planner__notice" role="alert">
          {planner.warning}
        </p>
      )}
      {planner.error && (
        <p className="planner__error" role="alert">
          {planner.error}
        </p>
      )}
      {planner.message && (
        <p className="planner__notice" role="status">
          {planner.message}
        </p>
      )}
      {planner.needsReview && (
        <p className="planner__notice" role="status">
          {planner.busyForDay
            ? 'Updating the remaining meals with your latest information.'
            : 'Your intake, preferences, schedule, or menu has changed. The saved plan needs an update.'}
        </p>
      )}
      {planner.busy && (
        <p className="planner__hint" role="status">
          {planner.busyForDay
            ? 'Checking menus, dietary labels, and available eating times…'
            : 'Updating another day in your weekly plan…'}
        </p>
      )}
      {!planner.plan && (
        <div className="planner__empty">
          <span className="planner__empty-icon">
            <AppIcon name="dining" size={27} />
          </span>
          <h3>A little less deciding. A little more enjoying.</h3>
          <p>Your plan uses the campus menu, your schedule, and what you’ve logged.</p>
        </div>
      )}
      {planner.plan && (
        <>
          <div className="planner__meta">
            <span className="planner__badge">
              {planner.plan.mode === 'claude' ? 'Claude-assisted' : 'Menu-based plan'}
            </span>
            <span>{formatDiningDate(date)}</span>
            <a href={DINING_SCHOOLS[0].sourceUrl} target="_blank" rel="noreferrer">
              Official dining menu ↗
            </a>
          </div>
          {planner.plan.notice && <p className="planner__hint">{planner.plan.notice}</p>}
          {planner.menuState === 'unavailable' && (
            <p className="planner__notice">
              The saved menu could not be checked for changes. Verify current availability with
              dining staff.
            </p>
          )}
          {projection && (
            <div className="planner__projection">
              <div className="planner__projection-heading">
                <h3>Your projected day</h3>
                <span>Logged + remaining planned foods</span>
              </div>
              <dl>
                {STATS.map((stat) => (
                  <div key={stat.id}>
                    <dt>{stat.label}</dt>
                    <dd>
                      {projection.projected.knownCounts[stat.id] || projection.projected.count === 0
                        ? formatAmount(projection.projected.totals[stat.id] ?? 0)
                        : '—'}{' '}
                      <small>{stat.unit}</small>
                    </dd>
                    <span>
                      of {formatAmount(planner.plan.goals[stat.id])} {stat.unit}
                    </span>
                    <span>
                      {projection.consumed.knownCounts[stat.id] || projection.consumed.count === 0
                        ? formatAmount(projection.consumed.totals[stat.id] ?? 0)
                        : '—'}{' '}
                      logged
                      {(projection.consumed.knownCounts[stat.id] ?? 0) < projection.consumed.count
                        ? ' (known)'
                        : ''}
                    </span>
                  </div>
                ))}
              </dl>
              <p className="planner__hint">
                Known nutrition only; missing values are excluded. Your daily intake changes only
                when you log food.
              </p>
            </div>
          )}
          <div className="planner__meals">
            {planner.plan.meals.map((meal) => (
              <PlannedMeal
                key={planner.plan.id + ':' + meal.id + ':' + meal.optionId}
                meal={meal}
                planner={planner}
                minute={minute}
              />
            ))}
          </div>
          {planner.plan.warnings.length > 0 && (
            <details className="planner__notes" open={!planner.plan.meals.length || undefined}>
              <summary>Plan notes ({planner.plan.warnings.length})</summary>
              <ul>
                {planner.plan.warnings.map((warning, index) => (
                  <li key={index}>{warning}</li>
                ))}
              </ul>
            </details>
          )}
          <p className="planner__hint">
            {planner.savedLocally ? 'Saved in this browser' : 'Not saved in this browser'} · Adjust
            actual portions before logging · <Link to={ROUTES.DINING}>Browse campus dining</Link>
          </p>
        </>
      )}
    </section>
  )
}

export default function NutritionPlanner({ date, activeDate, planner, view, setView, openDay }) {
  return (
    <div className="nutrition-planner">
      <div className="planner__views" role="group" aria-label="Meal plan period">
        <button type="button" aria-pressed={view === 'today'} onClick={() => setView('today')}>
          Today
        </button>
        <button type="button" aria-pressed={view !== 'today'} onClick={() => setView('week')}>
          This week
        </button>
      </div>
      {view === 'week' ? (
        <WeeklyMealPlan today={date} planner={planner} onOpenDay={openDay} />
      ) : (
        <>
          {view === 'day' && (
            <button
              className="planner__secondary planner__back"
              type="button"
              onClick={() => setView('week')}
            >
              ← Back to week
            </button>
          )}
          <DailyMealPlan key={activeDate} date={activeDate} today={date} planner={planner} />
        </>
      )}
    </div>
  )
}
