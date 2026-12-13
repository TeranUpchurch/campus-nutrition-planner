import { useState } from 'react'
import { Link } from 'react-router-dom'
import AppIcon from '@/components/AppIcon'
import {
  ACTIVITIES,
  EXERCISE_MAX_MINUTES,
  EXERCISE_NAME_LIMIT,
  estimateCalories,
  exerciseTotals,
  validateExercise,
} from '@shared/exercise'
import { formatCalories } from '@shared/foodLog'
import { useBodyWeight } from '@/hooks/useBodyWeight'
import { useExercise } from '@/hooks/useExercise'
import { useToast } from '@/hooks/useToast'
import { ROUTES } from '@/utils/navigation'
import { newId } from '@/utils/id'
import { FieldError } from './fields'
import { exerciseTotalText } from './exerciseText'
import { t } from '@/i18n'

const OTHER = 'other'
const EMPTY = { activity: ACTIVITIES[0].id, name: '', minutes: '', calories: '' }
const whole = (text) => (String(text).trim() === '' ? null : Number(text))

/**
 * Activity for the day shown (plan task M11). Calories burned are shown for
 * information only and are never added to the day's calorie target (the
 * owner's choice on 2026-12-08), so there is no "earn your food" framing.
 */
export default function ExerciseLog({ date, today }) {
  const { items, storageWarning, full, addItem, removeItem, restoreItem } = useExercise()
  const kg = useBodyWeight()
  const { showToast } = useToast()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState(EMPTY)
  const [errors, setErrors] = useState({})
  const day = items.filter((item) => item.date === date)
  const totals = exerciseTotals(items, date)
  const set = (field) => (event) =>
    setForm((current) => ({ ...current, [field]: event.target.value }))

  const submit = (event) => {
    event.preventDefault()
    const listed = ACTIVITIES.find((item) => item.id === form.activity)
    const minutes = whole(form.minutes) ?? NaN
    const typed = whole(form.calories)
    const estimate = typed === null ? estimateCalories(listed?.id, minutes, kg) : null
    const item = {
      id: newId(),
      date,
      name: listed ? listed.label : form.name.trim(),
      minutes,
      calories: typed ?? estimate,
      estimated: typed === null && estimate !== null,
    }
    const found = validateExercise(item, today)
    setErrors(found)
    if (Object.keys(found).length) {
      const first = ['name', 'minutes', 'calories'].find((field) => found[field])
      document.getElementById(`exercise-${first}`)?.focus()
      return
    }
    if (addItem(item)) {
      setForm(EMPTY)
      setOpen(false)
    }
  }
  const remove = (item) => {
    const index = items.indexOf(item)
    if (!removeItem(item.id)) return
    showToast({
      message: t('exercise.removed', { name: item.name }),
      actionLabel: t('toast.undo'),
      onAction: () => restoreItem(item, index),
    })
  }
  const field = (id, label, input, error, hint) => (
    <div className="log-food__field">
      <label htmlFor={`exercise-${id}`}>{label}</label>
      {input}
      {hint && (
        <p id={`exercise-${id}-hint`} className="log-food__exercise-hint">
          {hint}
        </p>
      )}
      <FieldError error={error} id={`exercise-${id}-error`} />
    </div>
  )
  const described = (id, hint) =>
    [hint && `exercise-${id}-hint`, errors[id] && `exercise-${id}-error`]
      .filter(Boolean)
      .join(' ') || undefined

  return (
    <section className="log-food__exercise" aria-labelledby="exercise-heading">
      <div className="log-food__exercise-head">
        <span className="log-food__exercise-icon" aria-hidden="true">
          <AppIcon name="activity" size={18} />
        </span>
        <h3 id="exercise-heading">{t('exercise.heading')}</h3>
        {totals.count > 0 && (
          <p className="log-food__exercise-total">{exerciseTotalText(totals)}</p>
        )}
      </div>
      {day.length > 0 && (
        <ul className="log-food__exercise-list">
          {day.map((item) => (
            <li key={item.id}>
              <span>
                <strong>{item.name}</strong>{' '}
                {item.calories === null
                  ? t('exercise.itemMinutes', { count: item.minutes })
                  : item.estimated
                    ? t('exercise.itemAbout', {
                        count: item.minutes,
                        calories: formatCalories(item.calories),
                      })
                    : t('exercise.item', {
                        count: item.minutes,
                        calories: formatCalories(item.calories),
                      })}
              </span>
              <button type="button" className="log-food__secondary" onClick={() => remove(item)}>
                {t('exercise.remove')}
                <span className="log-food__sr-only"> ({item.name})</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {open ? (
        <form className="log-food__exercise-form" onSubmit={submit} noValidate>
          {field(
            'activity',
            t('exercise.activity'),
            <select id="exercise-activity" value={form.activity} onChange={set('activity')}>
              {ACTIVITIES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
              <option value={OTHER}>{t('exercise.other')}</option>
            </select>,
          )}
          {form.activity === OTHER &&
            field(
              'name',
              t('exercise.name'),
              <input
                id="exercise-name"
                value={form.name}
                maxLength={EXERCISE_NAME_LIMIT}
                onChange={set('name')}
                aria-invalid={Boolean(errors.name)}
                aria-describedby={described('name')}
              />,
              errors.name,
            )}
          {field(
            'minutes',
            t('exercise.minutes'),
            <input
              id="exercise-minutes"
              type="number"
              inputMode="numeric"
              min="1"
              max={EXERCISE_MAX_MINUTES}
              step="1"
              value={form.minutes}
              onChange={set('minutes')}
              aria-invalid={Boolean(errors.minutes)}
              aria-describedby={described('minutes')}
            />,
            errors.minutes,
          )}
          {field(
            'calories',
            t('exercise.calories'),
            <input
              id="exercise-calories"
              type="number"
              inputMode="numeric"
              min="0"
              step="1"
              value={form.calories}
              onChange={set('calories')}
              aria-invalid={Boolean(errors.calories)}
              aria-describedby={described('calories', true)}
            />,
            errors.calories,
            form.activity === OTHER
              ? t('exercise.hintOther')
              : kg
                ? t('exercise.hintEstimate')
                : t('exercise.hintNoWeight'),
          )}
          <div className="log-food__exercise-actions">
            <button type="submit" className="log-food__primary">
              {t('exercise.add')}
            </button>
            <button
              type="button"
              className="log-food__secondary"
              onClick={() => {
                setOpen(false)
                setErrors({})
                requestAnimationFrame(() =>
                  document.querySelector('.log-food__exercise-open')?.focus(),
                )
              }}
            >
              {t('exercise.cancel')}
            </button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          className="log-food__secondary log-food__exercise-open"
          onClick={() => {
            setOpen(true)
            // The form replaces this button, so focus moves into it.
            requestAnimationFrame(() => document.getElementById('exercise-activity')?.focus())
          }}
          disabled={full || date > today}
        >
          {t('exercise.open')}
        </button>
      )}
      <FieldError error={storageWarning} id="exercise-storage-error" />
      <p className="log-food__exercise-note">
        {t('exercise.note')} {t('support.line')}{' '}
        {!kg && <Link to={ROUTES.WEIGHT}>{t('exercise.addWeight')}</Link>}
      </p>
    </section>
  )
}
