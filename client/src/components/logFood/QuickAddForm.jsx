import { useState } from 'react'
import { MAIN_NUTRIENTS, QUICK_ADD_MAX_CALORIES, quickAddEntry } from '@shared/foodLog'
import { FieldError } from './fields'
import { t } from '@/i18n'

const EMPTY = { calories: '', protein: '', carbs: '', fat: '' }

/**
 * Quick add (plan task M5): log calories, and macros if known, without naming a
 * food, like MyFitnessPal's Quick Add. Saved as an ordinary manual entry called
 * "Quick add", so it can be edited or removed like any other.
 */
export default function QuickAddForm({ date, meal, today, mealName, onSave }) {
  const [values, setValues] = useState(EMPTY)
  const [errors, setErrors] = useState({})
  const submit = (event) => {
    event.preventDefault()
    const { entry, errors: nextErrors } = quickAddEntry(values, {
      date,
      meal,
      today,
      name: t('quickAdd.name'),
      serving: t('quickAdd.serving'),
    })
    setErrors(nextErrors)
    const first = MAIN_NUTRIENTS.find((item) => nextErrors[item.id])
    if (first) {
      document.getElementById(`quick-${first.id}`)?.focus()
      return
    }
    if (Object.keys(nextErrors).length) return
    // Cleared after saving, so a second tap cannot log it twice.
    if (onSave(entry)) setValues(EMPTY)
  }
  const otherError = errors.meal || errors.date
  return (
    <form
      onSubmit={submit}
      noValidate
      className="log-food__quick-add"
      aria-labelledby="quick-add-heading"
    >
      <h3 id="quick-add-heading">{t('quickAdd.heading')}</h3>
      <p className="log-food__hint">{t('quickAdd.hint')}</p>
      <div className="log-food__quick-fields">
        {MAIN_NUTRIENTS.map((item) => (
          <div className="log-food__field" key={item.id}>
            <label htmlFor={`quick-${item.id}`}>
              {item.label}{' '}
              <span>
                ({item.unit}){item.id === 'calories' ? '' : `, ${t('quickAdd.optional')}`}
              </span>
            </label>
            <input
              id={`quick-${item.id}`}
              type="number"
              inputMode="decimal"
              min="0"
              max={item.id === 'calories' ? QUICK_ADD_MAX_CALORIES : 1000000}
              step="any"
              required={item.id === 'calories'}
              value={values[item.id]}
              onChange={(event) =>
                setValues((previous) => ({ ...previous, [item.id]: event.target.value }))
              }
              aria-invalid={Boolean(errors[item.id])}
              aria-describedby={errors[item.id] ? `quick-${item.id}-error` : undefined}
            />
            <FieldError error={errors[item.id]} id={`quick-${item.id}-error`} />
          </div>
        ))}
      </div>
      <FieldError error={otherError} id="quick-add-error" />
      <button type="submit" className="log-food__secondary log-food__quick-submit">
        {mealName
          ? t('quickAdd.submitMeal', { meal: mealName.toLowerCase() })
          : t('quickAdd.submit')}
      </button>
    </form>
  )
}
