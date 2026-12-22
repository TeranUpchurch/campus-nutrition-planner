import { memo, useDeferredValue, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  DINING_SCHOOLS,
  SCHOOL_STORAGE_KEY,
  campusToday,
  filterDiningMeals,
  formatDiningDate,
} from '@/data/dining'
import { closedPeriod } from '@shared/closedPeriod'
import { foodFromDining, formatCalories, validLogDate } from '@shared/foodLog'
import { useDiningMenu } from '@/hooks/useDiningMenu'
import { ROUTES } from '@/utils/navigation'
import AppIcon from '@/components/AppIcon'
import SkeletonCards from '@/components/SkeletonCards'
import FoodReview from './FoodReview'
import { formatNumber } from '@shared/locale'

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

function DiningPicker({ params, date, meal, errors, setErrors, onSave, focusEditor, onManual }) {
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
  // Filtering a big hall's menu (700+ foods) on every keystroke made typing lag;
  // the list follows the search a moment later instead (as on Campus Dining).
  const deferredSearch = useDeferredValue(search)
  const filtered = useMemo(
    () => (menu ? filterDiningMeals(menu.meals, { mealId: period, search: deferredSearch }) : []),
    [menu, period, deferredSearch],
  )
  const count = filtered.reduce(
    (sum, group) =>
      sum + group.stations.reduce((total, station) => total + station.items.length, 0),
    0,
  )
  const closed = menu && !menu.meals.length ? closedPeriod(menu) : null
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
        <>
          <p role="status" className="log-food__loading">
            Loading dining foods…
          </p>
          <SkeletonCards count={2} className="log-food__skeleton" />
        </>
      )}
      {error && (
        <div className="log-food__notice" role="alert">
          <p>{error}</p>
          <button type="button" className="log-food__secondary" onClick={reload}>
            Try again
          </button>{' '}
          {/* The Dining page needs the same menu, so offer a way that works (U20). */}
          {onManual && (
            <button type="button" className="log-food__secondary" onClick={onManual}>
              Enter it yourself
            </button>
          )}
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
          {count === 1
            ? `${formatNumber(count)} food available`
            : `${formatNumber(count)} foods available`}
        </p>
      )}
      {menu && !count && (
        <div className="log-food__empty">
          <h3>
            {menu.meals.length
              ? 'No matching foods'
              : closed
                ? `Closed ${closed}`
                : 'No menu published'}
          </h3>
          <p>
            {menu.meals.length
              ? 'Try another search, meal period, or menu date. You can always add a food manually.'
              : 'Try another menu date, or log it from Common foods or Manual entry above.'}
          </p>
        </div>
      )}
      {menu && (
        <DiningMenuList
          // A new search, period, school or date starts again from the top of the list.
          key={`${schoolId}:${menuDate}:${period}:${deferredSearch}`}
          groups={filtered}
          count={count}
          menu={menu}
          onSelect={(choice) => {
            setSelection(choice)
            setErrors({})
            focusEditor()
          }}
        />
      )}
      <p className="log-food__hint">
        Nutrition and ingredients come from {school.name}&rsquo;s published menu.{' '}
        <Link to={ROUTES.DINING}>View dining hours and all menu details.</Link>
      </p>
    </section>
  )
}

// The first foods show at once; the rest wait for "Show all", so opening the tab
// on a big hall's menu does not build hundreds of rows a student will not scroll to.
const FIRST_FOODS = 40

/** The matching foods, grouped by meal period and station. */
const DiningMenuList = memo(function DiningMenuList({ groups, count, menu, onSelect }) {
  const [showAll, setShowAll] = useState(false)
  let left = showAll ? Infinity : FIRST_FOODS
  const shown = []
  for (const group of groups) {
    const stations = []
    for (const station of group.stations) {
      if (left <= 0) break
      const items = station.items.slice(0, left)
      left -= items.length
      stations.push({ ...station, items, all: station })
    }
    if (stations.length) shown.push({ ...group, stations })
  }
  return (
    <div className="log-food__menu-results">
      {shown.map((group) => (
        <section key={group.id}>
          <h3>{group.name}</h3>
          {group.stations.map((station) => (
            <div className="log-food__station" key={station.id}>
              <h4>{station.name}</h4>
              {station.items.map((item, index) => {
                const food = foodFromDining(item, menu, group, station.all)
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
                          : `${formatCalories(food.nutrients.calories)} kcal per serving`}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="log-food__select"
                      aria-label={`Select ${item.name} from ${group.name}, ${station.name}`}
                      onClick={() => onSelect({ item, menu, period: group, station: station.all })}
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
      {!showAll && count > FIRST_FOODS && (
        <button
          type="button"
          className="log-food__secondary log-food__show-all"
          onClick={() => setShowAll(true)}
        >
          {count === 1
            ? `Show the ${formatNumber(count)} food`
            : `Show all ${formatNumber(count)} foods`}
        </button>
      )}
    </div>
  )
})

export default DiningPicker
