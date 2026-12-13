import { useEffect, useRef, useState } from 'react'
import { campusToday } from '@/data/dining'
import { EXTRA_NUTRIENTS, emptyManualFood, validateFoodEntry } from '@shared/foodLog'
import AppIcon from '@/components/AppIcon'
import { FieldError, NutrientFields, ServingsField } from './fields'

function ManualFoodForm({ date, meal, onSave, errors, setErrors, editing, onCancel, prefill }) {
  const [food, setFood] = useState(() =>
    editing
      ? {
          name: editing.name,
          serving: editing.serving,
          ingredients: editing.ingredients,
          nutrients: editing.nutrients,
        }
      : prefill
        ? {
            name: prefill.name,
            serving: prefill.serving,
            ingredients: prefill.ingredients,
            nutrients: prefill.nutrients,
          }
        : emptyManualFood(),
  )
  const [servings, setServings] = useState(editing?.servings ?? '1')
  const nameRef = useRef(null)
  // A barcode lookup remounts this form filled in; start the check at its first field.
  useEffect(() => {
    if (prefill) nameRef.current?.focus()
  }, [prefill])
  const update = (key, value) => setFood((previous) => ({ ...previous, [key]: value }))
  const updateNutrient = (id, value) =>
    setFood((previous) => ({ ...previous, nutrients: { ...previous.nutrients, [id]: value } }))
  const submit = (event) => {
    event.preventDefault()
    const draft = { ...food, id: editing?.id, date, meal, servings, source: 'manual' }
    const nextErrors = validateFoodEntry(draft, campusToday())
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return
    if (onSave(draft)) {
      setFood(emptyManualFood())
      setServings('1')
    }
  }
  return (
    <form onSubmit={submit} noValidate className="log-food__form">
      <div className="log-food__section-heading">
        <span className="log-food__section-icon">
          <AppIcon name="plus" />
        </span>
        <div>
          <h2>{editing ? 'Edit your food' : 'Add a food manually'}</h2>
          <p>Enter the amounts for one serving from a label or recipe.</p>
        </div>
      </div>
      <div className="log-food__field">
        <label htmlFor="food-name">Food name</label>
        <input
          ref={nameRef}
          id="food-name"
          value={food.name}
          maxLength="100"
          placeholder="e.g. Homemade chicken bowl"
          onChange={(event) => update('name', event.target.value)}
          aria-invalid={Boolean(errors.name)}
          aria-describedby={errors.name ? 'food-name-error' : undefined}
        />
        <FieldError error={errors.name} id="food-name-error" />
      </div>
      <div className="log-food__form-row">
        <div className="log-food__field">
          <label htmlFor="food-serving">One serving is</label>
          <input
            id="food-serving"
            value={food.serving}
            maxLength="120"
            placeholder="e.g. 1 bowl, 1 cup, or 100 g"
            onChange={(event) => update('serving', event.target.value)}
            aria-invalid={Boolean(errors.serving)}
            aria-describedby={errors.serving ? 'food-serving-error' : undefined}
          />
          <FieldError error={errors.serving} id="food-serving-error" />
        </div>
        <ServingsField servings={servings} setServings={setServings} error={errors.servings} />
      </div>
      <div>
        <h3>Nutrition per serving</h3>
        <p className="log-food__hint">
          Leave anything you don’t know blank. Enter 0 only when the amount is zero.
        </p>
      </div>
      <NutrientFields nutrients={food.nutrients} onChange={updateNutrient} errors={errors} />
      <details
        className="log-food__more"
        open={EXTRA_NUTRIENTS.some((item) => errors[item.id]) || undefined}
      >
        <summary>Vitamins &amp; minerals (optional)</summary>
        <NutrientFields
          nutrients={food.nutrients}
          onChange={updateNutrient}
          errors={errors}
          extra
        />
      </details>
      <div className="log-food__field">
        <label htmlFor="food-ingredients">
          Ingredients or notes <span>(optional)</span>
        </label>
        <textarea
          id="food-ingredients"
          rows="2"
          maxLength="1000"
          value={food.ingredients}
          placeholder="e.g. Chicken, brown rice, broccoli"
          onChange={(event) => update('ingredients', event.target.value)}
        />
        <FieldError error={errors.ingredients} id="food-ingredients-error" />
      </div>
      <div className="log-food__actions">
        <button className="log-food__primary" type="submit">
          <AppIcon name="plus" size={16} />
          {editing ? 'Save changes' : 'Add to food log'}
        </button>
        {editing && (
          <button className="log-food__secondary" type="button" onClick={onCancel}>
            Cancel edit
          </button>
        )}
      </div>
    </form>
  )
}

export default ManualFoodForm
