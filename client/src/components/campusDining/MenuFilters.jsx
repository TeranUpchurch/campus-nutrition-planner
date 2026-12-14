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
      {/* One tap per meal instead of a dropdown. */}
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
          aria-describedby={dietaryLabel !== 'all' ? 'dining-diet-note' : undefined}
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
        {/* Short enough to sit beside Dietary label on a phone; the full name is read out. */}
        <label htmlFor="dining-search">
          Search<span className="sr-only"> foods or ingredients</span>
        </label>
        <input
          id="dining-search"
          type="search"
          value={search}
          onChange={(event) => onSearch(event.target.value)}
          placeholder="e.g. chicken or tofu"
        />
      </div>
      {/* Issue 38: the full note is in the sidebar, which is below the menu on phones.
          Its own row, so it never pushes the search box out of line. */}
      {dietaryLabel !== 'all' && (
        <p id="dining-diet-note" className="dining__diet-note">
          Labels come from the dining menu and can be incomplete. With a food allergy, check with
          dining staff.
        </p>
      )}
    </div>
  )
}
