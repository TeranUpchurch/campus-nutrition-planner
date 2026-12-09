import { useRef, useState } from 'react'
import AppIcon from '@/components/AppIcon'
import DiningFoodCard from '@/components/DiningFoodCard'
import { foodLogLink } from '@/data/foodLog'
import { useDiningMenu } from '@/hooks/useDiningMenu'
import {
  DIETARY_LABELS,
  DINING_SCHOOLS,
  SCHOOL_STORAGE_KEY,
  campusToday,
  filterDiningMeals,
  formatDiningDate,
  resolveDiningSchool,
} from '@/data/dining'
import './CampusDining.css'

const schoolOptions = DINING_SCHOOLS.toSorted((a, b) => a.name.localeCompare(b.name, 'en'))
const schoolListId = 'dining-school-options'

function SchoolPicker({ value, error, onChange, onSelect }) {
  const input = useRef(null)
  const [query, setQuery] = useState(null)
  const [activeIndex, setActiveIndex] = useState(-1)
  const options = query
    ? schoolOptions.filter((school) =>
        [school.name.toLowerCase(), ...school.aliases].some((name) => name.includes(query)),
      )
    : schoolOptions
  const open = query !== null && options.length > 0
  const active = open ? options[activeIndex] : null

  function choose(school) {
    setQuery(null)
    setActiveIndex(-1)
    onSelect(school)
  }

  function handleKey(event) {
    if (event.nativeEvent.isComposing) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const direction = event.key === 'ArrowDown' ? 1 : -1
      if (!open) {
        setQuery('')
        setActiveIndex(direction === 1 ? 0 : schoolOptions.length - 1)
      } else {
        const next =
          activeIndex < 0 ? (direction === 1 ? 0 : options.length - 1) : activeIndex + direction
        setActiveIndex(Math.max(0, Math.min(options.length - 1, next)))
      }
    } else if (event.key === 'Escape' && open) {
      event.preventDefault()
      setQuery(null)
    } else if (event.key === 'Enter') {
      if (active) {
        event.preventDefault()
        choose(active)
      } else {
        setQuery(null)
      }
    }
  }

  return (
    <div className="dining__field">
      <label htmlFor="dining-school">Your school</label>
      <div
        className="dining__school-picker"
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setQuery(null)
        }}
      >
        <input
          ref={input}
          id="dining-school"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={open ? schoolListId : undefined}
          aria-activedescendant={active ? `${schoolListId}-${active.id}` : undefined}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? 'dining-school-error' : undefined}
          autoComplete="off"
          value={value}
          placeholder="Search or select a school"
          onClick={() => {
            if (!open) {
              setQuery('')
              setActiveIndex(-1)
            }
          }}
          onChange={(event) => {
            const next = event.target.value
            onChange(next)
            setQuery(next.trim().toLowerCase())
            setActiveIndex(-1)
          }}
          onKeyDown={handleKey}
        />
        <button
          type="button"
          className="dining__school-toggle"
          aria-label={open ? 'Hide schools' : 'Show all schools'}
          aria-expanded={open}
          aria-controls={open ? schoolListId : undefined}
          onClick={() => {
            input.current.focus()
            setQuery(open ? null : '')
            setActiveIndex(-1)
          }}
        >
          <AppIcon name="chevronDown" size={18} />
        </button>
        {open && (
          <ul
            className="dining__school-options"
            id={schoolListId}
            role="listbox"
            aria-label="Schools"
          >
            {options.map((school) => (
              <li
                key={school.id}
                id={`${schoolListId}-${school.id}`}
                role="option"
                aria-selected={school.id === active?.id}
                onPointerDown={(event) => event.preventDefault()}
                onClick={() => choose(school)}
              >
                {school.name}
              </li>
            ))}
          </ul>
        )}
      </div>
      {error && (
        <p id="dining-school-error" className="dining__error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

function storedSchool() {
  try {
    const id = localStorage.getItem(SCHOOL_STORAGE_KEY)
    return DINING_SCHOOLS.find((school) => school.id === id) ?? null
  } catch {
    return null
  }
}

function HoursList({ rows }) {
  return rows.length > 0 ? (
    <dl className="dining__hours-list">
      {rows.map((row, index) => (
        <div key={`${row.name}-${index}`}>
          <dt>{row.name}</dt>
          <dd>{row.hours}</dd>
        </div>
      ))}
    </dl>
  ) : (
    <p className="dining__muted">Hours have not been published for this date.</p>
  )
}

function CampusDining() {
  const [school, setSchool] = useState(storedSchool)
  const [schoolInput, setSchoolInput] = useState(() => school?.name ?? '')
  const [schoolError, setSchoolError] = useState('')
  const [storageWarning, setStorageWarning] = useState('')
  const [date, setDate] = useState(() => campusToday(new Date(), school?.timezone))
  const [mealId, setMealId] = useState('')
  const [search, setSearch] = useState('')
  const [dietaryLabel, setDietaryLabel] = useState('all')
  const { menu, availableDates, loading, error, reload } = useDiningMenu(school?.id, date)
  const selectedMeal = mealId || menu?.meals[0]?.id || 'all'
  const filteredMeals = menu
    ? filterDiningMeals(menu.meals, { mealId: selectedMeal, search, dietaryLabel })
    : []
  const itemCount = filteredMeals.reduce(
    (total, meal) =>
      total + meal.stations.reduce((count, station) => count + station.items.length, 0),
    0,
  )
  const dates = availableDates.some((option) => option.date === date)
    ? availableDates
    : [{ date, label: formatDiningDate(date) }, ...availableDates]

  const selectSchool = (next) => {
    if (next.id !== school?.id) {
      setDate(campusToday(new Date(), next.timezone))
      setMealId('')
    }
    setSchool(next)
    setSchoolInput(next.name)
    setSchoolError('')
    try {
      localStorage.setItem(SCHOOL_STORAGE_KEY, next.id)
      setStorageWarning('')
    } catch {
      setStorageWarning('Your school selection could not be saved in this browser.')
    }
  }

  const handleSchool = (event) => {
    event.preventDefault()
    const next = resolveDiningSchool(schoolInput)
    if (!next) {
      setSchoolError('Choose a school from the list of available campuses.')
      return
    }
    selectSchool(next)
    if (next.id === school?.id) reload()
  }

  return (
    <main className="dining" aria-labelledby="page-title">
      <h2 className="dining__title">Campus Dining</h2>
      <p className="dining__lede">
        Explore campus meals, dining hours, and the details behind your food.
      </p>
      <form className="dining__school-form" onSubmit={handleSchool}>
        <SchoolPicker
          value={schoolInput}
          error={schoolError}
          onSelect={selectSchool}
          onChange={(value) => {
            setSchoolInput(value)
            setSchoolError('')
          }}
        />
        <button type="submit" className="dining__primary">
          View dining
        </button>
      </form>
      {storageWarning && (
        <p className="dining__notice" role="alert">
          {storageWarning}
        </p>
      )}
      {!school ? (
        <section className="dining__welcome">
          <h3>Find your campus dining</h3>
          <p>Choose your school above to see its available dining menu.</p>
        </section>
      ) : (
        <>
          <div className="dining__cafe-heading">
            <div>
              <p className="dining__eyebrow">{school.name}</p>
              <h3>{school.cafe.name}</h3>
              <p className="dining__muted">Dining hours are shown in campus local time.</p>
            </div>
            <div className="dining__quick-links">
              {menu && <a href="#dining-hours">Dining hours ↓</a>}
              <a
                className="dining__source-link"
                href={menu?.sourceUrl || school.cafe.sourceUrl}
                target="_blank"
                rel="noreferrer"
              >
                Official dining website ↗
              </a>
            </div>
          </div>
          <div className="dining__date-bar">
            <div className="dining__field">
              <label htmlFor="dining-date">Menu date</label>
              <select
                id="dining-date"
                value={date}
                onChange={(event) => {
                  setDate(event.target.value)
                  setMealId('')
                }}
              >
                {dates.map((option) => (
                  <option key={option.date} value={option.date}>
                    {formatDiningDate(option.date)}
                    {option.date === campusToday(new Date(), school.timezone) ? ' (Today)' : ''}
                  </option>
                ))}
              </select>
            </div>
            <button type="button" className="dining__secondary" disabled={loading} onClick={reload}>
              Reload menu
            </button>
            {menu && (
              <p className="dining__checked">
                Menu checked{' '}
                {new Intl.DateTimeFormat('en-US', {
                  timeZone: menu.timezone,
                  dateStyle: 'medium',
                  timeStyle: 'short',
                }).format(new Date(menu.fetchedAt))}
              </p>
            )}
          </div>
          {loading && (
            <p className="dining__loading" role="status">
              Loading the menu for {formatDiningDate(date)}…
            </p>
          )}
          {error && (
            <section className="dining__notice dining__notice--error" role="alert">
              <h4>Dining information is unavailable</h4>
              <p>{error}</p>
              <button type="button" className="dining__secondary" onClick={reload}>
                Try again
              </button>{' '}
              <a href={school.cafe.sourceUrl} target="_blank" rel="noreferrer">
                View the official dining website
              </a>
            </section>
          )}
          {menu && (
            <>
              {menu.stale && (
                <p className="dining__notice" role="status">
                  Live dining information could not be refreshed. Showing the last saved menu for{' '}
                  {formatDiningDate(menu.date)}. Check the official site for changes.
                </p>
              )}
              <div className="dining__layout">
                <section className="dining__menu" aria-labelledby="dining-menu-heading">
                  <h4 id="dining-menu-heading">Menu for {formatDiningDate(date)}</h4>
                  <div className="dining__filters">
                    <div className="dining__field">
                      <label htmlFor="dining-meal">Meal period</label>
                      <select
                        id="dining-meal"
                        value={selectedMeal}
                        onChange={(event) => setMealId(event.target.value)}
                      >
                        <option value="all">All meals</option>
                        {menu.meals.map((meal) => (
                          <option key={meal.id} value={meal.id}>
                            {meal.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="dining__field">
                      <label htmlFor="dining-diet">Dietary label</label>
                      <select
                        id="dining-diet"
                        value={dietaryLabel}
                        onChange={(event) => setDietaryLabel(event.target.value)}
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
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder="e.g. chicken, tofu, or rice"
                      />
                    </div>
                  </div>
                  <p className="dining__result-count" role="status">
                    {itemCount} {itemCount === 1 ? 'menu item' : 'menu items'}
                    {dietaryLabel !== 'all' ? ` labeled ${dietaryLabel.toLowerCase()}` : ''}
                  </p>
                  {filteredMeals.length === 0 && (
                    <div className="dining__empty">
                      <h5>
                        {menu.meals.length === 0
                          ? 'No menu published for this date'
                          : 'No matching foods'}
                      </h5>
                      <p>
                        {menu.meals.length === 0
                          ? 'Dining hours may still be listed. Check the official site or select another date.'
                          : 'Try another meal period, dietary label, or search.'}
                      </p>
                      {(mealId !== 'all' || search || dietaryLabel !== 'all') && (
                        <button
                          type="button"
                          className="dining__secondary"
                          onClick={() => {
                            setMealId('all')
                            setSearch('')
                            setDietaryLabel('all')
                          }}
                        >
                          Clear filters
                        </button>
                      )}
                    </div>
                  )}
                  {filteredMeals.map((meal) => (
                    <section
                      key={meal.id}
                      className="dining__meal"
                      aria-labelledby={`dining-meal-${meal.id}`}
                    >
                      <div className="dining__meal-heading">
                        <h4 id={`dining-meal-${meal.id}`}>{meal.name}</h4>
                        <p>{meal.hours}</p>
                      </div>
                      {meal.message && <p className="dining__muted">{meal.message}</p>}
                      {meal.stations.map((station) => (
                        <section
                          key={station.id}
                          className="dining__station"
                          aria-labelledby={`dining-station-${meal.id}-${station.id}`}
                        >
                          <div className="dining__station-heading">
                            <h5 id={`dining-station-${meal.id}-${station.id}`}>{station.name}</h5>
                            {station.price && <span>{station.price}</span>}
                          </div>
                          {station.note && <p className="dining__muted">{station.note}</p>}
                          <div className="dining__foods">
                            {station.items.map((item, index) => (
                              <DiningFoodCard
                                key={`${item.id}-${index}`}
                                item={item}
                                location={{
                                  schoolId: school.id,
                                  date,
                                  mealId: meal.id,
                                  stationId: station.id,
                                }}
                                logTo={foodLogLink({ item, menu, meal, station })}
                              />
                            ))}
                          </div>
                        </section>
                      ))}
                    </section>
                  ))}
                </section>
                <aside className="dining__sidebar" aria-label="Dining hours and information">
                  <section className="dining__panel" id="dining-hours">
                    <h4>Hours for {formatDiningDate(date)}</h4>
                    {date === campusToday(new Date(), school.timezone) &&
                      menu.cafe.currentStatus && (
                        <p className="dining__muted">
                          Dining site reports: {menu.cafe.currentStatus}
                        </p>
                      )}
                    <HoursList rows={menu.hours.daily} />
                    <details className="dining__weekly-hours">
                      <summary>Weekly dining hours</summary>
                      <HoursList rows={menu.hours.weekly} />
                    </details>
                    {menu.cafe.weeklyMenuUrl && (
                      <a href={menu.cafe.weeklyMenuUrl} target="_blank" rel="noreferrer">
                        View / print the weekly menu ↗
                      </a>
                    )}
                  </section>
                  <section className="dining__panel">
                    <h4>About the food details</h4>
                    <p>
                      Nutrition, ingredients, and labels come from the official dining menu. Some
                      items do not have published details.
                    </p>
                    {school.id === 'ut-austin' && (
                      <p>UT Austin does not endorse CNP or the information as presented here.</p>
                    )}
                    <p>
                      Allergen labels can be incomplete, and food is prepared in shared kitchens.
                      For food allergies or specific dietary needs, speak with the dining manager.
                    </p>
                    {school.id === 'pacific' && (
                      <a
                        href="https://pacific.cafebonappetit.com/food-allergens/"
                        target="_blank"
                        rel="noreferrer"
                      >
                        Pacific allergy information ↗
                      </a>
                    )}
                  </section>
                  {menu.otherCafes.length > 0 && (
                    <section className="dining__panel">
                      <h4>Other dining locations</h4>
                      <p>Open their official menus and hours:</p>
                      <ul className="dining__cafe-links">
                        {menu.otherCafes.map((cafe) => (
                          <li key={cafe.url}>
                            <a href={cafe.url} target="_blank" rel="noreferrer">
                              {cafe.name} ↗
                            </a>
                          </li>
                        ))}
                      </ul>
                    </section>
                  )}
                </aside>
              </div>
            </>
          )}
        </>
      )}
    </main>
  )
}

export default CampusDining
