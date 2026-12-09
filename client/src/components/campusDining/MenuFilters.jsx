import { DIETARY_LABELS } from '@/data/dining'

/** Meal period buttons, dietary label and search for the menu. */
export default function MenuFilters({
  meals,
  selectedMeal,
  onMeal,
  dietaryLabel,
  onDietaryLabel,
  search,
  onSearch,
}) {
  return (
    <div className="dining__filters">
      {/* One tap per meal instead of a dropdown (plan task H3). */}
      <div className="dining__field dining__meal-tabs-field">
        <span id="dining-meal-label" className="dining__label">
          Meal period
        </span>
        <div className="dining__meal-tabs" role="group" aria-labelledby="dining-meal-label">
          {[...meals, { id: 'all', name: 'All meals' }].map((meal) => (
            <button
              key={meal.id}
              type="button"
              aria-pressed={selectedMeal === meal.id}
              onClick={() => onMeal(meal.id)}
            >
              {meal.name}
            </button>
          ))}
        </div>
      </div>
      <div className="dining__field">
        <label htmlFor="dining-diet">Dietary label</label>
        <select
          id="dining-diet"
          value={dietaryLabel}
          onChange={(event) => onDietaryLabel(event.target.value)}
        >
          <option value="all">All foods</option>
          {DIETARY_LABELS.map((label) => (
            <option key={label} value={label}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <div className="dining__field dining__search">
        <label htmlFor="dining-search">Search foods or ingredients</label>
        <input
          id="dining-search"
          type="search"
          value={search}
          onChange={(event) => onSearch(event.target.value)}
          placeholder="e.g. chicken, tofu, or rice"
        />
      </div>
    </div>
  )
}
