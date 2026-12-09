import { useState } from 'react'
import { reviewPortions, updatePortion } from '@/data/plannerView'

/** Choose the foods eaten and their actual servings, then log them. */
export default function MealReviewForm({ meal, disabled, onLog, onClose }) {
  const [portions, setPortions] = useState(() => reviewPortions(meal))
  const change = (index, update) => setPortions((current) => updatePortion(current, index, update))
  return (
    <form
      className="planner-meal__review"
      onSubmit={(event) => {
        event.preventDefault()
        if (onLog(portions)) onClose()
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
              onChange={(event) => change(index, { included: event.target.checked })}
            />
            {food.name}
          </label>
          <label>
            <span className="planner__sr-only">Servings eaten of {food.name}</span>
            <input
              type="number"
              inputMode="decimal"
              min="0.01"
              max="1000"
              step="any"
              required
              disabled={!portions[index]?.included}
              value={portions[index]?.servings ?? ''}
              onChange={(event) => change(index, { servings: event.target.value })}
            />
          </label>
        </div>
      ))}
      <div className="planner-meal__actions">
        <button className="planner__primary" type="submit" disabled={disabled}>
          Save eaten foods
        </button>
        <button className="planner__secondary" type="button" onClick={onClose}>
          Cancel
        </button>
      </div>
    </form>
  )
}
