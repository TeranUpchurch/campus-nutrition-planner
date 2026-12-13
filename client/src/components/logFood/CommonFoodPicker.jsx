import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { formatCalories } from '@shared/foodLog'
import { useSlowFlag } from '@/hooks/useSlowFlag'
import AppIcon from '@/components/AppIcon'
import api from '@/services/api'
import FoodReview from './FoodReview'
import { formatNumber } from '@shared/locale'

function CommonFoodPicker({ date, meal, errors, setErrors, onSave, focusEditor, onManual }) {
  const [params] = useSearchParams()
  // Quick actions can open Log Food with a search already typed (?q=pizza).
  const [search, setSearch] = useState(() => (params.get('q') ?? '').slice(0, 100))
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
          .catch((error) => {
            // services/api.js words offline, slow, busy and rate-limited failures for students.
            if (!controller.signal.aborted)
              setSnapshot({ query, attempt, error: error?.message || true })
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
  const slow = useSlowFlag(!result)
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
          {slow && ' This is taking longer than usual.'}
        </p>
      )}
      {result?.error && (
        <div className="log-food__notice">
          <p role="alert">
            Common foods are temporarily unavailable.{' '}
            {typeof result.error === 'string' && result.error}
          </p>
          <button
            type="button"
            className="log-food__secondary"
            onClick={() => setAttempt(attempt + 1)}
          >
            Try again
          </button>{' '}
          {onManual && (
            <button type="button" className="log-food__secondary" onClick={onManual}>
              Enter it yourself
            </button>
          )}
        </div>
      )}
      {result?.foods && (
        <div>
          <p className="log-food__hint" role="status">
            {query
              ? result.more
                ? `Showing the first ${result.foods.length} matches. Refine your search for more specific results.`
                : result.foods.length === 1
                  ? `${formatNumber(result.foods.length)} match`
                  : `${formatNumber(result.foods.length)} matches`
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
                    {formatCalories((food.nutrients.calories * portion.grams) / 100)} kcal ·{' '}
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

export default CommonFoodPicker
