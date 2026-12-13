import { Link } from 'react-router-dom'
import AppIcon from '@/components/AppIcon'
import EntryDetails from '@/components/logFood/EntryDetails'
import { formatDiningDate } from '@/data/dining'
import {
  MEALS,
  MAIN_NUTRIENTS,
  servingText,
  formatCalories,
  formatTotal,
  validLogDate,
} from '@shared/foodLog'
import { useState } from 'react'
import { shiftDay, shortDayName } from '@/data/logDay'
import { SAVED_NAME_LIMIT, suggestedMealName } from '@shared/savedFoods'
import { FieldError } from '@/components/logFood/fields'
import StarToggle from './StarToggle'
import WaterTracker from '@/components/WaterTracker'
import DayNote from './DayNote'
import ExerciseLog from './ExerciseLog'
import { ROUTES } from '@/utils/navigation'
import { formatNumber } from '@shared/locale'

/**
 * The chosen day's log: totals and each food by meal (plan task U11). On a past
 * day, a meal or the whole day can be copied to today; an empty meal can be
 * copied from the day before (plan task M2).
 */
export default function FoodJournal({
  date,
  dayEntries,
  summary,
  today,
  previousEntries = [],
  copied = new Set(),
  onCopy,
  onSaveMeal,
  isStarred = () => false,
  onToggleStar,
  onEdit,
  onRemove,
}) {
  // The meal being named for saving (plan task M7), its name and any error.
  const [naming, setNaming] = useState(null)
  const [mealLabel, setMealLabel] = useState('')
  const [nameError, setNameError] = useState('')
  const startNaming = (group, foods) => {
    setNaming(group.id)
    setMealLabel(suggestedMealName(foods))
    setNameError('')
  }
  const submitName = (event, foods) => {
    event.preventDefault()
    const error = onSaveMeal(mealLabel, foods)
    setNameError(error)
    if (!error) setNaming(null)
  }
  const isPast = validLogDate(date) && date < today
  const previousDay = validLogDate(date) ? shiftDay(date, -1) : ''
  const previousName =
    previousDay === shiftDay(today, -1)
      ? 'yesterday'
      : previousDay && shortDayName(previousDay, today)
  // Copied as a whole, or meal by meal.
  const dayCopied =
    copied.has(`${date}>${today}>day`) ||
    (dayEntries.length > 0 &&
      dayEntries.every((entry) => copied.has(`${date}>${today}>${entry.meal}`)))
  const copyButton = (meal) => {
    const done = dayCopied || copied.has(`${date}>${today}>${meal.id}`)
    return (
      <button
        type="button"
        className="log-food__copy"
        onClick={() => done || onCopy(date, today, meal.id)}
        // aria-disabled, not disabled: the button keeps keyboard focus after a copy.
        aria-disabled={done || undefined}
      >
        {done ? 'Copied' : 'Copy to today'}
        {/* Which meal, for screen readers: the button sits beside the meal's heading. */}
        <span className="log-food__sr-only"> ({meal.name})</span>
      </button>
    )
  }
  return (
    <aside className="log-food__journal" aria-labelledby="journal-heading">
      <div className="log-food__journal-heading">
        <div>
          <h2 id="journal-heading">Your food log</h2>
          <p>{validLogDate(date) ? formatDiningDate(date) : 'Choose a date'}</p>
        </div>
        <span className="log-food__count">
          {dayEntries.length === 1
            ? `${formatNumber(dayEntries.length)} food`
            : `${formatNumber(dayEntries.length)} foods`}
        </span>
      </div>
      <div className="log-food__totals">
        {MAIN_NUTRIENTS.map((item) => (
          <div key={item.id}>
            <span>{item.label}</span>
            <strong>
              {summary.totals[item.id] !== undefined
                ? formatTotal(summary.totals[item.id], item.unit)
                : dayEntries.length
                  ? '—'
                  : '0'}{' '}
              <small>{item.unit}</small>
            </strong>
          </div>
        ))}
      </div>
      <p className="log-food__hint">
        Totals include known amounts only
        {dayEntries.some(
          (entry) => !MAIN_NUTRIENTS.every((item) => Object.hasOwn(entry.nutrients, item.id)),
        )
          ? '; some foods have missing nutrition'
          : ''}
        .
      </p>
      {validLogDate(date) && today && (
        <WaterTracker date={date} today={today} id="journal-water" className="water--inset" />
      )}
      {isPast && dayEntries.length > 0 && (
        <button
          type="button"
          className="log-food__copy log-food__copy--day"
          onClick={() => dayCopied || onCopy(date, today)}
          aria-disabled={dayCopied || undefined}
        >
          <AppIcon name="plus" size={15} />
          {dayCopied ? 'Copied' : 'Copy this day to today'}
        </button>
      )}
      {!dayEntries.length && (
        <div className="log-food__empty">
          <span>
            <AppIcon name="apple" size={27} />
          </span>
          <h3>Your day starts here</h3>
          <p>
            Foods you add will appear under each meal, and your dashboard will update automatically.
          </p>
        </div>
      )}
      {MEALS.map((group) => {
        const foods = dayEntries.filter((entry) => entry.meal === group.id)
        if (!foods.length) {
          const earlier = previousEntries.filter((entry) => entry.meal === group.id).length
          if (!earlier) return null
          return (
            <section className="log-food__meal-group log-food__meal-group--empty" key={group.id}>
              <div className="log-food__meal-heading">
                <h3>{group.name}</h3>
                <button
                  type="button"
                  className="log-food__copy"
                  onClick={() => onCopy(previousDay, date, group.id)}
                >
                  {earlier === 1
                    ? `Copy ${formatNumber(earlier)} food from ${previousName}`
                    : `Copy ${formatNumber(earlier)} foods from ${previousName}`}
                  <span className="log-food__sr-only"> ({group.name})</span>
                </button>
              </div>
            </section>
          )
        }
        return (
          <section className="log-food__meal-group" key={group.id}>
            <div className="log-food__meal-heading">
              <h3>
                {group.name}
                <span>{foods.length}</span>
              </h3>
              <div className="log-food__meal-tools">
                {onSaveMeal && naming !== group.id && (
                  <button
                    type="button"
                    className="log-food__copy"
                    onClick={() => startNaming(group, foods)}
                  >
                    {'Save meal'}
                    <span className="log-food__sr-only"> ({group.name})</span>
                  </button>
                )}
                {isPast && copyButton(group)}
              </div>
            </div>
            {naming === group.id && (
              <form
                className="log-food__name-meal"
                onSubmit={(event) => submitName(event, foods)}
                noValidate
              >
                <div className="log-food__field">
                  <label htmlFor={`save-meal-${group.id}`}>
                    {`Name this ${group.name.toLowerCase()}`}
                  </label>
                  <input
                    id={`save-meal-${group.id}`}
                    value={mealLabel}
                    maxLength={SAVED_NAME_LIMIT}
                    autoFocus
                    onChange={(event) => setMealLabel(event.target.value)}
                    aria-invalid={Boolean(nameError)}
                    aria-describedby={nameError ? `save-meal-${group.id}-error` : undefined}
                  />
                  <FieldError error={nameError} id={`save-meal-${group.id}-error`} />
                </div>
                <div className="log-food__name-actions">
                  <button type="submit" className="log-food__primary">
                    {'Save'}
                  </button>
                  <button
                    type="button"
                    className="log-food__secondary"
                    onClick={() => setNaming(null)}
                  >
                    {'Cancel'}
                  </button>
                </div>
              </form>
            )}
            {foods.map((entry) => (
              <article className="log-food__entry" key={entry.id}>
                <div className="log-food__entry-top">
                  <div>
                    <h4>{entry.name}</h4>
                    <p>
                      {servingText(entry.servings, entry.serving)}
                      <span className="log-food__entry-source">
                        {' · '}
                        {entry.source === 'common'
                          ? 'USDA estimate'
                          : entry.dining
                            ? 'Campus dining'
                            : 'Manual entry'}
                      </span>
                    </p>
                  </div>
                  <strong>
                    {entry.nutrients.calories === undefined
                      ? 'kcal unknown'
                      : `${formatCalories(entry.nutrients.calories * entry.servings)} kcal`}
                  </strong>
                </div>
                <EntryDetails entry={entry} />
                <div className="log-food__entry-actions">
                  <button
                    type="button"
                    onClick={() => onEdit(entry)}
                    aria-label={`Edit ${entry.name}`}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemove(entry)}
                    aria-label={`Remove ${entry.name}`}
                  >
                    Remove
                  </button>
                  {onToggleStar && (
                    <StarToggle entry={entry} starred={isStarred(entry)} onToggle={onToggleStar} />
                  )}
                </div>
              </article>
            ))}
          </section>
        )
      })}
      {validLogDate(date) && today && <ExerciseLog date={date} today={today} />}
      {validLogDate(date) && today && <DayNote date={date} today={today} />}
      <Link className="log-food__dashboard-link" to={ROUTES.DASHBOARD}>
        View daily nutrition <AppIcon name="arrow" size={16} />
      </Link>
      <p className="log-food__storage-note">Saved in this browser.</p>
    </aside>
  )
}
