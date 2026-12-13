import { MAIN_NUTRIENTS, EXTRA_NUTRIENTS } from '@shared/foodLog'

export function FieldError({ error, id }) {
  return error ? (
    <p id={id} className="log-food__error">
      {error}
    </p>
  ) : null
}

export function NutrientFields({ nutrients, onChange, errors, extra = false }) {
  return (
    <div className={`log-food__nutrient-fields ${extra ? 'log-food__nutrient-fields--extra' : ''}`}>
      {(extra ? EXTRA_NUTRIENTS : MAIN_NUTRIENTS).map((item) => (
        <div className="log-food__field" key={item.id}>
          <label htmlFor={`food-${item.id}`}>
            {item.label} <span>({item.unit})</span>
          </label>
          <input
            id={`food-${item.id}`}
            type="number"
            inputMode="decimal"
            min="0"
            max="1000000"
            step="any"
            placeholder="Not known"
            value={nutrients[item.id] ?? ''}
            onChange={(event) => onChange(item.id, event.target.value)}
            aria-invalid={Boolean(errors[item.id])}
            aria-describedby={errors[item.id] ? `food-${item.id}-error` : undefined}
          />
          <FieldError error={errors[item.id]} id={`food-${item.id}-error`} />
        </div>
      ))}
    </div>
  )
}

export function ServingsField({ servings, setServings, error }) {
  return (
    <div className="log-food__field">
      <label htmlFor="food-servings">Servings eaten</label>
      <input
        id="food-servings"
        type="number"
        inputMode="decimal"
        min="0.01"
        max="1000"
        step="any"
        value={servings}
        onChange={(event) => setServings(event.target.value)}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? 'food-servings-error' : 'food-servings-help'}
      />
      <FieldError error={error} id="food-servings-error" />
      <p className="log-food__hint" id="food-servings-help">
        Use 0.5 for half a serving or 2 for two servings.
      </p>
    </div>
  )
}
