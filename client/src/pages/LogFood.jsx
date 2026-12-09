import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import AppIcon from '@/components/AppIcon'
import DiningFoodCard from '@/components/DiningFoodCard'
import { useFoodLog } from '@/hooks/useFoodLog'
import { useDiningMenu } from '@/hooks/useDiningMenu'
import { useDiningFood } from '@/hooks/useDiningFood'
import {
  DINING_SCHOOLS,
  SCHOOL_STORAGE_KEY,
  campusToday,
  filterDiningMeals,
  formatDiningDate,
} from '@/data/dining'
import {
  MEALS,
  MAIN_NUTRIENTS,
  EXTRA_NUTRIENTS,
  emptyManualFood,
  entriesForDate,
  foodFromCommon,
  foodFromDining,
  formatAmount,
  recentFoods,
  repeatFoodEntry,
  summarizeFoodLog,
  validLogDate,
  validateFoodEntry,
} from '@/data/foodLog'
import api from '@/services/api'
import { ROUTES } from '@/utils/navigation'
import './LogFood.css'
import './CampusDining.css'

function FieldError({ error, id }) {
  return error ? (
    <p id={id} className="log-food__error">
      {error}
    </p>
  ) : null
}

function NutrientFields({ nutrients, onChange, errors, extra = false }) {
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

function ServingsField({ servings, setServings, error }) {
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

function ManualFoodForm({ date, meal, onSave, errors, setErrors, editing, onCancel }) {
  const [food, setFood] = useState(() =>
    editing
      ? {
          name: editing.name,
          serving: editing.serving,
          ingredients: editing.ingredients,
          nutrients: editing.nutrients,
        }
      : emptyManualFood(),
  )
  const [servings, setServings] = useState(editing?.servings ?? '1')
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
                ? `${formatAmount(food.nutrients[nutrient.id] * Number(servings))} ${nutrient.unit}`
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

function CommonFoodPicker({ date, meal, errors, setErrors, onSave, focusEditor }) {
  const [search, setSearch] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [snapshot, setSnapshot] = useState(null)
  const [selection, setSelection] = useState(null)
  const searchRef = useRef(null)
  const query = search.trim()

  useEffect(() => {
    const controller = new AbortController()
    const timer = setTimeout(
      () => {
        api
          .get('/common-foods', { params: { q: query }, signal: controller.signal })
          .then(({ data }) => {
            if (!controller.signal.aborted) setSnapshot({ query, attempt, ...data })
          })
          .catch(() => {
            if (!controller.signal.aborted) setSnapshot({ query, attempt, error: true })
          })
      },
      query ? 180 : 0,
    )
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [query, attempt])

  const result = snapshot?.query === query && snapshot.attempt === attempt ? snapshot : null
  const clearSelection = () => {
    setSelection(null)
    setErrors({})
    requestAnimationFrame(() => searchRef.current?.focus({ preventScroll: true }))
  }
  if (selection)
    return (
      <FoodReview
        commonFood={selection}
        date={date}
        meal={meal}
        errors={errors}
        setErrors={setErrors}
        onSave={(entry) => {
          if (onSave(entry)) clearSelection()
        }}
        onCancel={clearSelection}
      />
    )
  return (
    <section className="log-food__picker" aria-labelledby="common-foods-heading">
      <div className="log-food__section-heading">
        <span className="log-food__section-icon">
          <AppIcon name="apple" />
        </span>
        <div>
          <h2 id="common-foods-heading">Choose a common food</h2>
          <p>Search everyday foods and prepared dishes with USDA nutrition estimates.</p>
        </div>
      </div>
      <div className="log-food__field">
        <label htmlFor="log-common-search">Search common foods</label>
        <input
          id="log-common-search"
          ref={searchRef}
          type="search"
          placeholder="Try cheese pizza or chicken fried rice"
          maxLength={100}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>
      {!result && (
        <p className="log-food__hint" role="status">
          Loading foods…
        </p>
      )}
      {result?.error && (
        <div className="log-food__notice">
          <p role="status">Common foods are temporarily unavailable.</p>
          <button
            type="button"
            className="log-food__secondary"
            onClick={() => setAttempt(attempt + 1)}
          >
            Retry
          </button>
        </div>
      )}
      {result?.foods && (
        <div>
          <p className="log-food__hint" role="status">
            {query
              ? result.more
                ? `Showing the first ${result.foods.length} matches. Refine your search for more specific results.`
                : `${result.foods.length} ${result.foods.length === 1 ? 'match' : 'matches'}`
              : 'Quick picks'}
          </p>
          {result.foods.length === 0 && (
            <p className="log-food__hint">Try another food name or use Manual entry.</p>
          )}
          {result.foods.map((food) => {
            const portion = food.portions[0]
            return (
              <article className="log-food__menu-item" key={food.id}>
                <div>
                  <h3>{food.name}</h3>
                  <span>
                    {formatAmount((food.nutrients.calories * portion.grams) / 100)} kcal ·{' '}
                    {portion.label}
                  </span>
                </div>
                <button
                  type="button"
                  className="log-food__select"
                  aria-label={`Select ${food.name}`}
                  onClick={() => {
                    setSelection(food)
                    setErrors({})
                    focusEditor()
                    requestAnimationFrame(() =>
                      document.getElementById('food-portion')?.focus({ preventScroll: true }),
                    )
                  }}
                >
                  <AppIcon name="plus" size={18} />
                  <span>Select</span>
                </button>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}

function initialSchool(params) {
  if (DINING_SCHOOLS.some((school) => school.id === params.get('school')))
    return params.get('school')
  try {
    const stored = localStorage.getItem(SCHOOL_STORAGE_KEY)
    if (DINING_SCHOOLS.some((school) => school.id === stored)) return stored
  } catch {
    /* Default to the first supported school. */
  }
  return DINING_SCHOOLS[0].id
}

function DiningPicker({ params, date, meal, errors, setErrors, onSave, focusEditor }) {
  const [schoolId, setSchoolId] = useState(() => initialSchool(params))
  const school = DINING_SCHOOLS.find((option) => option.id === schoolId)
  const [menuDate, setMenuDate] = useState(() =>
    validLogDate(params.get('menuDate'))
      ? params.get('menuDate')
      : campusToday(new Date(), school.timezone),
  )
  const [search, setSearch] = useState('')
  const [period, setPeriod] = useState('all')
  const [selection, setSelection] = useState(null)
  const [requestedDismissed, setRequestedDismissed] = useState(false)
  const { menu, availableDates, loading, error, reload } = useDiningMenu(schoolId, menuDate)
  const dates = availableDates.some((option) => option.date === menuDate)
    ? availableDates
    : [{ date: menuDate }, ...availableDates]
  const requestedMeal = menu?.meals.find((item) => item.id === params.get('period'))
  const requestedStation = requestedMeal?.stations.find((item) => item.id === params.get('station'))
  const requestedItem = requestedStation?.items.find((item) => item.id === params.get('food'))
  const requested =
    !requestedDismissed && requestedItem
      ? {
          item: requestedItem,
          menu,
          period: requestedMeal,
          station: requestedStation,
        }
      : null
  const selected = selection || requested
  const filtered = menu ? filterDiningMeals(menu.meals, { mealId: period, search }) : []
  const count = filtered.reduce(
    (sum, group) =>
      sum + group.stations.reduce((total, station) => total + station.items.length, 0),
    0,
  )
  const clearSelection = () => {
    setSelection(null)
    setRequestedDismissed(true)
    setErrors({})
  }
  if (selected)
    return (
      <FoodReview
        key={`${selected.menu.school.id}:${selected.item.id}:${selected.menu.date}`}
        selection={selected}
        date={date}
        meal={meal}
        errors={errors}
        setErrors={setErrors}
        onSave={(entry) => {
          const saved = onSave(entry)
          if (saved) clearSelection()
          return saved
        }}
        onCancel={clearSelection}
      />
    )
  return (
    <section className="log-food__picker">
      <div className="log-food__section-heading">
        <span className="log-food__section-icon">
          <AppIcon name="dining" />
        </span>
        <div>
          <h2>Choose a dining hall food</h2>
          <p>Browse the published menu for your campus.</p>
        </div>
      </div>
      <div className="log-food__form-row">
        <div className="log-food__field">
          <label htmlFor="log-school">School</label>
          <select
            id="log-school"
            value={schoolId}
            onChange={(event) => {
              const next = DINING_SCHOOLS.find((option) => option.id === event.target.value)
              setSchoolId(next.id)
              setMenuDate(campusToday(new Date(), next.timezone))
              setPeriod('all')
              setRequestedDismissed(true)
            }}
          >
            {DINING_SCHOOLS.map((school) => (
              <option key={school.id} value={school.id}>
                {school.name}
              </option>
            ))}
          </select>
        </div>
        <div className="log-food__field">
          <label htmlFor="log-menu-date">Menu date</label>
          <select
            id="log-menu-date"
            value={menuDate}
            onChange={(event) => {
              setMenuDate(event.target.value)
              setPeriod('all')
              setRequestedDismissed(true)
            }}
          >
            {dates.map((option) => (
              <option key={option.date} value={option.date}>
                {formatDiningDate(option.date)}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="log-food__form-row">
        <div className="log-food__field">
          <label htmlFor="log-menu-search">Search foods or ingredients</label>
          <input
            id="log-menu-search"
            type="search"
            placeholder="e.g. chicken, rice, or cookie"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <div className="log-food__field">
          <label htmlFor="log-menu-period">Menu meal period</label>
          <select
            id="log-menu-period"
            value={period}
            onChange={(event) => setPeriod(event.target.value)}
          >
            <option value="all">All meal periods</option>
            {menu?.meals.map((group) => (
              <option key={group.id} value={group.id}>
                {group.name}
              </option>
            ))}
          </select>
        </div>
      </div>
      {loading && (
        <p role="status" className="log-food__notice">
          Loading dining foods…
        </p>
      )}
      {error && (
        <div className="log-food__notice" role="alert">
          <p>{error}</p>
          <button type="button" className="log-food__secondary" onClick={reload}>
            Try again
          </button>{' '}
          <Link to={ROUTES.DINING}>View campus dining</Link>
        </div>
      )}
      {menu?.stale && (
        <p className="log-food__notice" role="status">
          Showing the last saved menu for this date. The live menu could not be refreshed.
        </p>
      )}
      {params.get('food') && !requestedDismissed && menu && !requestedItem && (
        <p className="log-food__notice">
          That food is no longer listed on this menu. Choose another food below or enter it
          manually.
        </p>
      )}
      {menu && (
        <p className="log-food__hint" role="status">
          {count} {count === 1 ? 'food' : 'foods'} available
        </p>
      )}
      {menu && !count && (
        <div className="log-food__empty">
          <h3>{menu.meals.length ? 'No matching foods' : 'No menu published'}</h3>
          <p>Try another search, meal period, or menu date. You can always add a food manually.</p>
        </div>
      )}
      <div className="log-food__menu-results">
        {filtered.map((group) => (
          <section key={group.id}>
            <h3>{group.name}</h3>
            {group.stations.map((station) => (
              <div className="log-food__station" key={station.id}>
                <h4>{station.name}</h4>
                {station.items.map((item, index) => {
                  const food = foodFromDining(item, menu, group, station)
                  return (
                    <article className="log-food__menu-item" key={`${item.id}:${index}`}>
                      <div>
                        <h5>{item.name}</h5>
                        {item.description && <p>{item.description}</p>}
                        <span>
                          {food.nutrients.calories === undefined
                            ? item.detailUrl
                              ? 'See published food details'
                              : 'Calories not published'
                            : `${formatAmount(food.nutrients.calories)} kcal per serving`}
                        </span>
                      </div>
                      <button
                        type="button"
                        className="log-food__select"
                        aria-label={`Select ${item.name} from ${group.name}, ${station.name}`}
                        onClick={() => {
                          setSelection({ item, menu, period: group, station })
                          setErrors({})
                          focusEditor()
                        }}
                      >
                        <AppIcon name="plus" size={18} />
                        <span>Select</span>
                      </button>
                    </article>
                  )
                })}
              </div>
            ))}
          </section>
        ))}
      </div>
      <p className="log-food__hint">
        Nutrition and ingredients are provided by Bon Appétit.{' '}
        <Link to={ROUTES.DINING}>View dining hours and all menu details.</Link>
      </p>
    </section>
  )
}

function EntryDetails({ entry }) {
  return (
    <details className="log-food__entry-details">
      <summary>
        Food details<span className="dining__sr-only"> for {entry.name}</span>
      </summary>
      {entry.common ? (
        <p>
          <a href={`https://fdc.nal.usda.gov/food-details/${entry.common.fdcId}/nutrients`}>
            View USDA FoodData Central entry
          </a>
        </p>
      ) : (
        <p>{entry.ingredients || 'Ingredients not entered or published.'}</p>
      )}
      {entry.dining && (
        <>
          <p>
            {entry.dining.schoolName} · {entry.dining.cafeName} · {entry.dining.mealPeriod} ·{' '}
            {entry.dining.station}
          </p>
          <p>Menu: {formatDiningDate(entry.dining.menuDate)}</p>
          {entry.dining.labels?.length > 0 && (
            <p>Published labels: {entry.dining.labels.join(', ')}</p>
          )}
        </>
      )}
      <dl>
        {Object.entries(entry.nutrients).map(([id, value]) => {
          const meta = [...MAIN_NUTRIENTS, ...EXTRA_NUTRIENTS].find((item) => item.id === id)
          return (
            <div key={id}>
              <dt>{meta.label}</dt>
              <dd>
                {formatAmount(value * entry.servings)} {meta.unit}
              </dd>
            </div>
          )
        })}
      </dl>
      {entry.dining?.publishedNutrition?.length > 0 && (
        <details>
          <summary>Original published nutrition</summary>
          <dl>
            {entry.dining.publishedNutrition.map((row) => (
              <div key={row.id}>
                <dt>{row.label}</dt>
                <dd>
                  {row.value} {row.unit}
                </dd>
              </div>
            ))}
          </dl>
        </details>
      )}
      <p className="log-food__hint">
        Logged amounts scale to {formatAmount(entry.servings)}{' '}
        {entry.servings === 1 ? 'serving' : 'servings'}. Unlisted amounts are excluded from totals.
      </p>
    </details>
  )
}

function FoodLogger({ params }) {
  const { entries, storageWarning, saveEntry, removeEntry, restoreEntry } = useFoodLog()
  const [date, setDate] = useState(campusToday)
  const [meal, setMeal] = useState(() =>
    MEALS.some((item) => item.id === params.get('meal')) ? params.get('meal') : '',
  )
  const requestedSource = params.get('source')
  const [source, setSource] = useState(
    ['dining', 'manual'].includes(requestedSource) ? requestedSource : 'common',
  )
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [removed, setRemoved] = useState(null)
  const [editing, setEditing] = useState(null)
  const [repeating, setRepeating] = useState(null)
  const editorRef = useRef(null)
  const focusEditor = () =>
    requestAnimationFrame(() => editorRef.current?.scrollIntoView({ block: 'start' }))
  const changeDate = (event) => {
    setDate(event.target.value)
    setErrors({})
    setMessage('')
  }
  const setFormErrors = (nextErrors) => {
    setErrors(nextErrors)
    const first = Object.keys(nextErrors)[0]
    if (first)
      requestAnimationFrame(() =>
        document
          .getElementById(['meal', 'date'].includes(first) ? `log-${first}` : `food-${first}`)
          ?.focus(),
      )
  }
  const dayEntries = entriesForDate(entries, date)
  const recent = recentFoods(entries)
  const summary = summarizeFoodLog(dayEntries)
  const save = (entry) => {
    if (!saveEntry(entry)) return false
    setMessage(
      `${entry.name} ${editing ? 'updated' : 'added'} to ${MEALS.find((item) => item.id === entry.meal).name.toLowerCase()}.`,
    )
    setEditing(null)
    setRepeating(null)
    setErrors({})
    setRemoved(null)
    return true
  }
  const startEdit = (entry) => {
    setRepeating(null)
    setEditing(entry)
    setDate(entry.date)
    setMeal(entry.meal)
    setSource(entry.source)
    setErrors({})
    setMessage('')
    focusEditor()
  }
  const cancelEdit = () => {
    setEditing(null)
    setRepeating(null)
    setErrors({})
  }
  const startRepeat = (entry) => {
    const nextDate = campusToday()
    const nextMeal = meal || entry.meal
    setDate(nextDate)
    setMeal(nextMeal)
    setRepeating(repeatFoodEntry(entry, nextDate, nextMeal))
    setEditing(null)
    setErrors({})
    setMessage('')
    focusEditor()
    requestAnimationFrame(() => document.getElementById('food-servings')?.focus())
  }
  const remove = (entry) => {
    if (removeEntry(entry.id)) {
      setRemoved(entry)
      setMessage(`${entry.name} removed.`)
      if (editing?.id === entry.id) cancelEdit()
    }
  }
  const switchSource = (next) => {
    setSource(next)
    cancelEdit()
    setMessage('')
  }
  return (
    <main className="log-food" aria-labelledby="page-title">
      <section className="log-food__destination" aria-label="Meal and log date">
        <div>
          <p className="log-food__eyebrow">Your food journal</p>
          <h2>
            {editing ? 'Update a logged food' : repeating ? 'Have it again' : 'What did you eat?'}
          </h2>
          <p>Choose a meal, add your food, and keep track of your day.</p>
        </div>
        <div className="log-food__field">
          <label htmlFor="log-date">Log date</label>
          <input
            id="log-date"
            type="date"
            value={date}
            min="2000-01-01"
            max={campusToday()}
            onChange={changeDate}
            onInput={changeDate}
            aria-invalid={Boolean(errors.date)}
            aria-describedby={errors.date ? 'log-date-error' : undefined}
          />
          <FieldError error={errors.date} id="log-date-error" />
        </div>
        <div className="log-food__field">
          <label htmlFor="log-meal">Log to meal</label>
          <select
            id="log-meal"
            value={meal}
            onChange={(event) => {
              setMeal(event.target.value)
              setErrors({})
            }}
            aria-invalid={Boolean(errors.meal)}
            aria-describedby={errors.meal ? 'log-meal-error' : undefined}
          >
            <option value="">Choose a meal</option>
            {MEALS.map((item) => (
              <option value={item.id} key={item.id}>
                {item.name}
              </option>
            ))}
          </select>
          <FieldError error={errors.meal} id="log-meal-error" />
        </div>
      </section>
      <div className="log-food__feedback" role="status" aria-live="polite">
        {message || (removed ? `${removed.name} removed.` : '')}
        {removed && (
          <button
            className="log-food__undo"
            type="button"
            onClick={() => {
              if (restoreEntry(removed)) {
                setMessage(`${removed.name} restored.`)
                setRemoved(null)
              }
            }}
          >
            Undo
          </button>
        )}
      </div>
      {storageWarning && (
        <p className="log-food__notice" role="alert">
          {storageWarning}
        </p>
      )}
      {Object.keys(errors).length > 0 && (
        <p className="log-food__error-summary" role="alert">
          {errors.dining || errors.common || 'Check the highlighted fields before saving.'}
        </p>
      )}
      {!editing && !repeating && (
        <section className="log-food__recent" aria-labelledby="recent-foods-heading">
          <h2 id="recent-foods-heading">Recent foods</h2>
          <p className="log-food__hint">
            {recent.length
              ? 'Have a usual? Log it again with today’s date, then review your meal and servings.'
              : 'Foods you log will appear here for a quicker next time.'}
          </p>
          {recent.length > 0 && (
            <ul className="log-food__recent-list">
              {recent.map((entry) => (
                <li key={entry.id}>
                  <div>
                    <h3>{entry.name}</h3>
                    <p>
                      {formatAmount(entry.servings)} × {entry.serving}
                    </p>
                    <span>
                      {entry.source === 'common'
                        ? 'USDA estimate'
                        : entry.source === 'dining'
                          ? entry.dining.cafeName
                          : 'Manual entry'}
                    </span>
                  </div>
                  <button
                    className="log-food__secondary"
                    type="button"
                    onClick={() => startRepeat(entry)}
                    aria-label={`Log ${entry.name} again`}
                  >
                    Log again <AppIcon name="plus" size={14} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      <div className="log-food__layout">
        <section className="log-food__editor" aria-label="Add or edit food" ref={editorRef}>
          {!editing && !repeating && (
            <div className="log-food__source-toggle" role="group" aria-label="Food source">
              <button
                type="button"
                aria-pressed={source === 'common'}
                onClick={() => switchSource('common')}
              >
                <AppIcon name="apple" size={18} />
                Common foods
              </button>
              <button
                type="button"
                aria-pressed={source === 'dining'}
                onClick={() => switchSource('dining')}
              >
                <AppIcon name="dining" size={18} />
                Dining hall
              </button>
              <button
                type="button"
                aria-pressed={source === 'manual'}
                onClick={() => switchSource('manual')}
              >
                <AppIcon name="plus" size={18} />
                Manual entry
              </button>
            </div>
          )}
          {repeating ? (
            <FoodReview
              key={repeating.name + repeating.serving}
              food={repeating}
              date={date}
              meal={meal}
              errors={errors}
              setErrors={setFormErrors}
              onSave={save}
              repeating
              onCancel={cancelEdit}
            />
          ) : source === 'manual' ? (
            <ManualFoodForm
              key={editing?.id ?? 'new'}
              date={date}
              meal={meal}
              errors={errors}
              setErrors={setFormErrors}
              onSave={save}
              editing={editing}
              onCancel={cancelEdit}
            />
          ) : editing ? (
            <FoodReview
              key={editing.id}
              food={editing}
              date={date}
              meal={meal}
              errors={errors}
              setErrors={setFormErrors}
              onSave={save}
              editing={editing}
              onCancel={cancelEdit}
            />
          ) : source === 'common' ? (
            <CommonFoodPicker
              date={date}
              meal={meal}
              errors={errors}
              setErrors={setFormErrors}
              onSave={save}
              focusEditor={focusEditor}
            />
          ) : (
            <DiningPicker
              params={params}
              date={date}
              meal={meal}
              errors={errors}
              setErrors={setFormErrors}
              onSave={save}
              focusEditor={focusEditor}
            />
          )}
        </section>
        <aside className="log-food__journal" aria-labelledby="journal-heading">
          <div className="log-food__journal-heading">
            <div>
              <h2 id="journal-heading">Your food log</h2>
              <p>{validLogDate(date) ? formatDiningDate(date) : 'Choose a date'}</p>
            </div>
            <span className="log-food__count">
              {dayEntries.length} {dayEntries.length === 1 ? 'food' : 'foods'}
            </span>
          </div>
          <div className="log-food__totals">
            {MAIN_NUTRIENTS.map((item) => (
              <div key={item.id}>
                <span>{item.label}</span>
                <strong>
                  {summary.totals[item.id] !== undefined
                    ? formatAmount(summary.totals[item.id])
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
          {!dayEntries.length && (
            <div className="log-food__empty">
              <span>
                <AppIcon name="apple" size={27} />
              </span>
              <h3>Your day starts here</h3>
              <p>
                Foods you add will appear under each meal, and your dashboard will update
                automatically.
              </p>
            </div>
          )}
          {MEALS.map((group) => {
            const foods = dayEntries.filter((entry) => entry.meal === group.id)
            if (!foods.length) return null
            return (
              <section className="log-food__meal-group" key={group.id}>
                <h3>
                  {group.name}
                  <span>{foods.length}</span>
                </h3>
                {foods.map((entry) => (
                  <article className="log-food__entry" key={entry.id}>
                    <div className="log-food__entry-top">
                      <div>
                        <h4>{entry.name}</h4>
                        <p>
                          {formatAmount(entry.servings)} × {entry.serving}
                        </p>
                        <span className="log-food__entry-source">
                          {entry.source === 'common'
                            ? 'USDA estimate'
                            : entry.dining
                              ? 'Campus dining'
                              : 'Manual entry'}
                        </span>
                      </div>
                      <strong>
                        {entry.nutrients.calories === undefined
                          ? 'kcal unknown'
                          : `${formatAmount(entry.nutrients.calories * entry.servings)} kcal`}
                      </strong>
                    </div>
                    <EntryDetails entry={entry} />
                    <div className="log-food__entry-actions">
                      <button
                        type="button"
                        onClick={() => startEdit(entry)}
                        aria-label={`Edit ${entry.name}`}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => remove(entry)}
                        aria-label={`Remove ${entry.name}`}
                      >
                        Remove
                      </button>
                    </div>
                  </article>
                ))}
              </section>
            )
          })}
          <Link className="log-food__dashboard-link" to={ROUTES.DASHBOARD}>
            View daily nutrition <AppIcon name="arrow" size={16} />
          </Link>
          <p className="log-food__storage-note">Saved in this browser.</p>
        </aside>
      </div>
    </main>
  )
}

function LogFood() {
  const [params] = useSearchParams()
  return <FoodLogger key={params.toString()} params={params} />
}

export default LogFood
