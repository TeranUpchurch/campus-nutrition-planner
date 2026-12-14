import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { useDiningMenu } from '@/hooks/useDiningMenu'
import { useSlowFlag } from '@/hooks/useSlowFlag'
import { useQuickDiningLog } from '@/hooks/useQuickDiningLog'
import {
  DINING_SCHOOLS,
  SCHOOL_STORAGE_KEY,
  campusToday,
  defaultMealId,
  diningMenuSummary,
  diningStatusOpen,
  filterDiningMeals,
  formatDiningDate,
  menuDateOptions,
  resolveDiningSchool,
} from '@/data/dining'
import SchoolPicker from '@/components/campusDining/SchoolPicker'
import SchoolCards from '@/components/campusDining/SchoolCards'
import MenuFilters from '@/components/campusDining/MenuFilters'
import DiningMenuResults from '@/components/campusDining/DiningMenuResults'
import DiningPicks from '@/components/campusDining/DiningPicks'
import DiningSidebar from '@/components/campusDining/DiningSidebar'
import SkeletonCards from '@/components/SkeletonCards'
import { formatDate } from '@shared/locale'
import './CampusDining.css'

function storedSchool() {
  try {
    const id = localStorage.getItem(SCHOOL_STORAGE_KEY)
    return DINING_SCHOOLS.find((school) => school.id === id) ?? null
  } catch {
    return null
  }
}

function CampusDining() {
  const [school, setSchool] = useState(storedSchool)
  const [schoolInput, setSchoolInput] = useState(() => school?.name ?? '')
  const [schoolError, setSchoolError] = useState('')
  const [storageWarning, setStorageWarning] = useState('')
  const [date, setDate] = useState(() => campusToday(new Date(), school?.timezone))
  const [mealId, setMealId] = useState('')
  const quickLog = useQuickDiningLog()
  const [search, setSearch] = useState('')
  const [dietaryLabel, setDietaryLabel] = useState('all')
  const { menu, availableDates, loading, error, reload } = useDiningMenu(school?.id, date)
  const slow = useSlowFlag(loading)
  // Today's menu opens on the meal being served now or next (not always breakfast).
  const selectedMeal = mealId || defaultMealId(menu)
  // Typing updates the box at once; filtering a long menu follows a moment
  // later, so keystrokes never wait for the list to re-render.
  const deferredSearch = useDeferredValue(search)
  const filteredMeals = useMemo(
    () =>
      menu
        ? filterDiningMeals(menu.meals, {
            mealId: selectedMeal,
            search: deferredSearch,
            dietaryLabel,
          })
        : [],
    [menu, selectedMeal, deferredSearch, dietaryLabel],
  )
  const summary = useMemo(
    () => diningMenuSummary(filteredMeals, { search: deferredSearch, dietaryLabel }),
    [filteredMeals, deferredSearch, dietaryLabel],
  )
  const pickMeal = menu?.meals.find((meal) => meal.id === selectedMeal)
  const dates = menuDateOptions(availableDates, date)
  const clearFilters = useCallback(() => {
    setMealId('all')
    setSearch('')
    setDietaryLabel('all')
  }, [])

  // Picking a school card replaces the card list, so the pressed button is gone:
  // move focus to the dining hall heading instead of losing it (walkthrough H11).
  const cafeHeading = useRef(null)
  const focusCafe = useRef(false)
  useEffect(() => {
    if (focusCafe.current && school) {
      focusCafe.current = false
      cafeHeading.current?.focus()
    }
  }, [school])

  // With a school chosen, the picker folds into one "Change school" line, so
  // the menu starts higher on phones (docs/UX_PLAN.md, U12).
  const [changingSchool, setChangingSchool] = useState(false)
  // Focus follows the toggle: into the school box, or back to "Change school".
  const schoolToggled = useRef(false)
  const changeButton = useRef(null)
  useEffect(() => {
    if (!schoolToggled.current) return
    schoolToggled.current = false
    if (changingSchool) document.getElementById('dining-school')?.focus()
    else changeButton.current?.focus()
  }, [changingSchool])
  const toggleSchool = (open) => {
    schoolToggled.current = true
    setChangingSchool(open)
  }

  const selectSchool = (next) => {
    setChangingSchool(false)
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
      {/* First visit: only the school cards below, one way to choose (U5). */}
      {school && !changingSchool && (
        <p className="dining__school-line">
          <span>{school.name}</span>
          <button
            type="button"
            ref={changeButton}
            className="dining__link-button"
            onClick={() => toggleSchool(true)}
          >
            Change school
          </button>
        </p>
      )}
      {school && changingSchool && (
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
          <button
            type="button"
            className="dining__link-button"
            onClick={() => {
              toggleSchool(false)
              setSchoolInput(school.name)
              setSchoolError('')
            }}
          >
            Cancel
          </button>
        </form>
      )}
      {storageWarning && (
        <p className="dining__notice" role="alert">
          {storageWarning}
        </p>
      )}
      {!school ? (
        <section className="dining__welcome" aria-labelledby="dining-welcome-title">
          <h3 id="dining-welcome-title">Choose your school</h3>
          <p>Tap your campus to see today's menu. We'll remember it for next time.</p>
          <SchoolCards
            onSelect={(option) => {
              focusCafe.current = true
              selectSchool(option)
            }}
          />
        </section>
      ) : (
        <>
          <div className="dining__cafe-heading">
            {/* The school is named on the line above; this card is the hall itself. */}
            <div>
              <h3 ref={cafeHeading} tabIndex={-1}>
                {school.cafe.name}
              </h3>
              {/* Status at a glance, in the dining site's own words (phase D). */}
              {menu?.cafe.currentStatus && date === campusToday(new Date(), school.timezone) && (
                <p
                  className={`dining__status${
                    diningStatusOpen(menu.cafe.currentStatus) ? ' dining__status--open' : ''
                  }`}
                >
                  <span className="dining__status-dot" aria-hidden="true" />
                  {menu.cafe.currentStatus}
                  <span className="dining__status-source">As reported by the dining site</span>
                </p>
              )}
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
          </div>
          {loading && (
            <p className="dining__loading" role="status">
              Loading the menu for {formatDiningDate(date)}…
              {slow && ' This is taking longer than usual; the dining service may be waking up.'}
            </p>
          )}
          {loading && <SkeletonCards count={4} className="dining__skeleton" />}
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
                  {/* The date picker just above already shows the date; screen readers
                      still get the section's name. */}
                  <h4 id="dining-menu-heading" className="sr-only">
                    Menu for {formatDiningDate(date)}
                  </h4>
                  {/* Nothing to filter on a day without a menu. */}
                  {menu.meals.length > 0 && (
                    <MenuFilters
                      meals={menu.meals}
                      selectedMeal={selectedMeal}
                      onMeal={setMealId}
                      dietaryLabel={dietaryLabel}
                      onDietaryLabel={setDietaryLabel}
                      search={search}
                      onSearch={setSearch}
                    />
                  )}
                  {/* While searching or filtering, the student is looking for something else. */}
                  {pickMeal && !deferredSearch && dietaryLabel === 'all' && (
                    <DiningPicks menu={menu} meal={pickMeal} school={school} onLog={quickLog} />
                  )}
                  <DiningMenuResults
                    menu={menu}
                    school={school}
                    date={date}
                    meals={filteredMeals}
                    summary={summary}
                    filtered={mealId !== 'all' || deferredSearch !== '' || dietaryLabel !== 'all'}
                    dietaryLabel={dietaryLabel}
                    onClearFilters={clearFilters}
                    onLog={quickLog}
                  />
                  {/* Below the foods: on a phone the menu itself should start on the
                      first screen. While an error shows, its Try again does this (U21). */}
                  <p className="dining__checked">
                    {menu.fetchedAt &&
                      `Menu checked ${formatDate(new Date(menu.fetchedAt), {
                        timeZone: menu.timezone,
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}`}
                    {!error && (
                      <button
                        type="button"
                        className="dining__link-button"
                        disabled={loading}
                        onClick={reload}
                      >
                        Reload menu
                      </button>
                    )}
                  </p>
                </section>
                <DiningSidebar menu={menu} school={school} date={date} />
              </div>
            </>
          )}
        </>
      )}
    </main>
  )
}

export default CampusDining
