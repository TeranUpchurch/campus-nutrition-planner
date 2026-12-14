import { useState } from 'react'
import { campusToday, formatDiningDate } from '@/data/dining'
import {
  MAIN_NUTRIENTS,
  foodFromCommon,
  foodFromDining,
  formatAmount,
  formatTotal,
  validateFoodEntry,
} from '@shared/foodLog'
import { useDiningFood } from '@/hooks/useDiningFood'
import AppIcon from '@/components/AppIcon'
import DiningFoodCard from '@/components/DiningFoodCard'
import { ServingsField } from './fields'

function FoodReview({
  food: savedFood,
  selection,
  commonFood,
  date,
  meal,
  onSave,
  errors,
  setErrors,
  editing,
  onCancel,
  repeating = false,
}) {
  const [servings, setServings] = useState(editing?.servings ?? savedFood?.servings ?? '1')
  const [portionIndex, setPortionIndex] = useState(0)
  const location = selection && {
    schoolId: selection.menu.school.id,
    date: selection.menu.date,
    mealId: selection.period.id,
    stationId: selection.station.id,
  }
  const { food: item, loading, error, retry } = useDiningFood(selection?.item, location, true)
  let food = savedFood
  if (selection) food = foodFromDining(item, selection.menu, selection.period, selection.station)
  if (commonFood) food = foodFromCommon(commonFood, commonFood.portions[portionIndex])
  const isCommon = food.source === 'common'
  const submit = (event) => {
    event.preventDefault()
    if (loading) return
    const draft = { ...food, id: editing?.id, date, meal, servings }
    const nextErrors = validateFoodEntry(draft, campusToday())
    setErrors(nextErrors)
    if (!Object.keys(nextErrors).length) onSave(draft)
  }
  return (
    <form className="log-food__form" onSubmit={submit} noValidate>
      <div className="log-food__section-heading">
        <span className="log-food__section-icon">
          <AppIcon name={isCommon ? 'apple' : food.source === 'manual' ? 'plus' : 'dining'} />
        </span>
        <div>
          <h2>
            {editing ? 'Edit logged food' : repeating ? 'Log this food again' : 'Review your food'}
          </h2>
          <p>
            {isCommon
              ? 'USDA nutrition estimate'
              : food.source === 'manual'
                ? 'Your saved nutrition per serving'
                : `${food.dining.cafeName} · ${food.dining.mealPeriod}`}
          </p>
        </div>
      </div>
      {loading && (
        <p className="log-food__notice" role="status">
          Loading published nutrition…
        </p>
      )}
      {error && (
        <p className="log-food__notice" role="status">
          {error}{' '}
          <button type="button" onClick={retry}>
            Retry
          </button>
        </p>
      )}
      {item ? (
        <DiningFoodCard item={item} />
      ) : (
        <div>
          <h3>{food.name}</h3>
          {!commonFood && <p className="log-food__hint">One serving: {food.serving}</p>}
        </div>
      )}
      {!loading &&
        !MAIN_NUTRIENTS.every((nutrient) => Object.hasOwn(food.nutrients, nutrient.id)) && (
          <p className="log-food__notice">
            Some nutrition is missing. You can still log this food; only known amounts count toward
            your totals.
          </p>
        )}
      <div className={commonFood ? 'log-food__form-row' : undefined}>
        {commonFood && (
          <div className="log-food__field">
            <label htmlFor="food-portion">Serving size</label>
            <select
              id="food-portion"
              value={portionIndex}
              onChange={(event) => setPortionIndex(Number(event.target.value))}
            >
              {commonFood.portions.map(({ label, grams }, index) => (
                <option key={`${label}:${grams}`} value={index}>
                  {label === '100 g' ? label : `${label} (${formatAmount(grams)} g)`}
                </option>
              ))}
            </select>
          </div>
        )}
        <ServingsField servings={servings} setServings={setServings} error={errors.servings} />
      </div>
      <div className="log-food__preview" aria-label="Nutrition for your portion">
        {MAIN_NUTRIENTS.map((nutrient) => (
          <div key={nutrient.id}>
            <span>{nutrient.label}</span>
            <strong>
              {food.nutrients[nutrient.id] !== undefined && Number(servings) > 0
                ? `${formatTotal(food.nutrients[nutrient.id] * Number(servings), nutrient.unit)} ${nutrient.unit}`
                : 'Not known'}
            </strong>
          </div>
        ))}
      </div>
      <p className="log-food__hint">
        {repeating && 'Uses nutrition from your previous log. '}
        {food.source === 'manual'
          ? 'Nutrition scales with servings eaten.'
          : isCommon
            ? 'Nutrition is estimated for a typical preparation and scales with the amount you log.'
            : `Nutrition scales with servings eaten. Menu from ${formatDiningDate(food.dining.menuDate)}. Your log date is selected above.`}
      </p>
      <div className="log-food__actions">
        <button type="submit" className="log-food__primary" disabled={loading}>
          <AppIcon name="plus" size={16} />
          {editing ? 'Save changes' : 'Add to food log'}
        </button>
        <button type="button" className="log-food__secondary" onClick={onCancel}>
          {editing ? 'Cancel edit' : repeating ? 'Cancel' : 'Choose another food'}
        </button>
      </div>
    </form>
  )
}

export default FoodReview
