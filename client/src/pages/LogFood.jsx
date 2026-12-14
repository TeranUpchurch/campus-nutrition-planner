import { useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { campusToday, selectedDiningSchool } from '@/data/dining'
import { campusMinute } from '@/data/planning'
import {
  MEALS,
  copyFoodEntries,
  entriesForDate,
  mealForMinute,
  recentFoods,
  repeatFoodEntry,
  summarizeFoodLog,
  validateFoodEntry,
} from '@shared/foodLog'
import { initialLogFoodState, logFoodReducer } from '@/data/logFoodState'
import { isLoggableDay, logDayFromParam, shiftDay, shortDayName } from '@/data/logDay'
import { useFoodLog } from '@/hooks/useFoodLog'
import { useSavedFoods } from '@/hooks/useSavedFoods'
import { foodItem, mealItem, savedItemDrafts, starredItem } from '@shared/savedFoods'
import { newId } from '@/utils/id'
import { useToast } from '@/hooks/useToast'
import AppIcon from '@/components/AppIcon'
import { FieldError } from '@/components/logFood/fields'
import ManualFoodForm from '@/components/logFood/ManualFoodForm'
import FoodReview from '@/components/logFood/FoodReview'
import CommonFoodPicker from '@/components/logFood/CommonFoodPicker'
import DiningPicker from '@/components/logFood/DiningPicker'
import RecentFoods from '@/components/logFood/RecentFoods'
import SavedFoods from '@/components/logFood/SavedFoods'
import FoodJournal from '@/components/logFood/FoodJournal'
import QuickAddForm from '@/components/logFood/QuickAddForm'
import BarcodeLookup from '@/components/logFood/BarcodeLookup'
import AiFoodEstimate from '@/components/logFood/AiFoodEstimate'
import DayNavigator from '@/components/DayNavigator'
import './LogFood.css'
import './CampusDining.css'

function FoodLogger({ params, setSearchParams }) {
  const {
    entries,
    storageWarning,
    saveEntry,
    saveEntries,
    removeEntry,
    removeEntries,
    restoreEntry,
  } = useFoodLog()
  const [state, dispatch] = useReducer(logFoodReducer, params, (initialParams) =>
    initialLogFoodState({
      params: initialParams,
      today: campusToday(),
      defaultMeal: mealForMinute(campusMinute(new Date(), selectedDiningSchool().timezone)),
      entries,
    }),
  )
  const { date, meal, source, errors, message, undo, editing, repeating } = state
  const editorRef = useRef(null)
  const focusEditor = () =>
    requestAnimationFrame(() => editorRef.current?.scrollIntoView({ block: 'start' }))
  // Opened from a link to one logged food (Today's meal cards): show its editor,
  // then drop ?edit= so a reload after saving does not open it again.
  useEffect(() => {
    if (!params.has('edit')) return
    if (editing) focusEditor()
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current)
        next.delete('edit')
        return next
      },
      { replace: true },
    )
    // Once, on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const changeDate = (next) => dispatch({ type: 'date', date: next })
  const today = campusToday()
  // The day lives in the address (`?date=`), replaced rather than pushed, so a
  // reload or a shared link keeps it and Back still leaves the page.
  // Today is the default and is left out of the address.
  const paramDate = params.get('date')
  useEffect(() => {
    if (date === (paramDate ?? today)) return
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (date === today) next.delete('date')
        else next.set('date', date)
        return next
      },
      { replace: true },
    )
    // Only the chosen day drives this; the address catching up must not re-run it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date])
  // The address changed by itself (the Log link in the menu, Back, an edited URL).
  useEffect(() => {
    const wanted = logDayFromParam(paramDate, today)
    if (wanted !== date) dispatch({ type: 'date', date: wanted })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paramDate])
  const setFormErrors = (nextErrors) => {
    dispatch({ type: 'errors', errors: nextErrors })
    const first = Object.keys(nextErrors)[0]
    if (first)
      requestAnimationFrame(() =>
        document
          .querySelector(
            first === 'meal'
              ? 'input[name="log-meal"]'
              : first === 'date'
                ? '#log-date'
                : `#food-${first}`,
          )
          ?.focus(),
      )
  }
  const dayEntries = entriesForDate(entries, date)
  // The day before, for "Copy from yesterday" on its empty meals.
  const previousEntries = isLoggableDay(date, today)
    ? entriesForDate(entries, shiftDay(date, -1))
    : []
  const recent = recentFoods(entries)
  const summary = summarizeFoodLog(dayEntries)
  const save = (entry) => {
    const saved = saveEntry(entry)
    if (!saved) return false
    dispatch({ type: 'saved', entry, saved })
    return true
  }
  // Copies already made from this page, so a second tap cannot copy a meal twice
  // (like the triple-click check on Add). Undo makes a copy possible again.
  const [copied, setCopied] = useState(() => new Set())
  // A packaged food found by barcode, shown in the manual form to check.
  const [prefill, setPrefill] = useState(null)
  // Copy a meal or a whole day: new entries, with Undo in the toast.
  const copyFoods = (fromDate, toDate, meal) => {
    const key = `${fromDate}>${toDate}>${meal ?? 'day'}`
    if (copied.has(key) || copied.has(`${fromDate}>${toDate}>day`)) return
    // A whole-day copy leaves out meals already copied on their own.
    const drafts = copyFoodEntries(entries, fromDate, toDate, meal).filter(
      (draft) => meal || !copied.has(`${fromDate}>${toDate}>${draft.meal}`),
    )
    const added = drafts.length && saveEntries(drafts)
    if (!added) return
    setCopied((keys) => new Set(keys).add(key))
    dispatch({
      type: 'copied',
      ids: added.map((entry) => entry.id),
      key,
      day:
        toDate === today
          ? 'today'
          : toDate === shiftDay(today, -1)
            ? 'yesterday'
            : shortDayName(toDate, today),
    })
  }
  // Runs against the current log, so changes made since are kept.
  // Saved meals and favorites.
  const saved = useSavedFoods()
  const logSaved = (item) => {
    const added = meal && saveEntries(savedItemDrafts(item, date, meal))
    if (added) dispatch({ type: 'savedLogged', ids: added.map((e) => e.id), name: item.name })
  }
  const removeSaved = (item) => {
    const index = saved.items.findIndex((existing) => existing.id === item.id)
    if (saved.removeItem(item.id)) dispatch({ type: 'savedRemoved', item, index })
  }
  /** Saves a logged meal under a name; returns an error message, or '' when saved. */
  const saveMeal = (name, foods) => {
    if (saved.full) return 'You have 50 saved meals and favorites. Remove one to save another.'
    const item = mealItem(newId(), name, foods)
    if (!name.trim()) return 'Enter a name for this meal.'
    if (!saved.addItem(item))
      return 'This meal could not be saved. Check browser storage and try again.'
    dispatch({ type: 'savedAdded', item })
    return ''
  }
  const isStarred = (entry) => Boolean(starredItem(saved.items, entry))
  const toggleStar = (entry) => {
    const existing = starredItem(saved.items, entry)
    if (existing) return removeSaved(existing)
    const item = foodItem(newId(), entry)
    if (saved.addItem(item)) dispatch({ type: 'savedAdded', item })
  }
  const undoLast = () => {
    if (!undo) return
    const { type, entry, previous } = undo
    if (type === 'logSaved') {
      if (removeEntries(undo.ids)) dispatch({ type: 'undone' })
      return
    }
    if (type === 'savedAdd' || type === 'savedRemove') {
      const done =
        type === 'savedAdd'
          ? saved.removeItem(undo.item.id)
          : saved.restoreItem(undo.item, undo.index)
      if (done) dispatch({ type: 'undone' })
      return
    }
    if (type === 'copy') {
      if (!removeEntries(undo.ids)) return
      setCopied((keys) => {
        const next = new Set(keys)
        next.delete(undo.key)
        return next
      })
      dispatch({ type: 'undone' })
      return
    }
    const done =
      type === 'add'
        ? removeEntry(entry.id)
        : type === 'edit'
          ? saveEntry(previous)
          : restoreEntry(entry)
    if (done) dispatch({ type: 'undone' })
  }
  // The toast's Undo always runs the latest undoLast: an older copy would hold an
  // older food log and could drop changes made since.
  const undoRef = useRef(undoLast)
  useLayoutEffect(() => {
    undoRef.current = undoLast
  })
  const { showToast, dismissToast } = useToast()
  // Each change gets a new message and Undo, shown as a toast so it is in view
  // wherever the change was made. A cleared message closes it.
  useEffect(() => {
    if (!message) return dismissToast()
    showToast({
      message,
      ...(undo && { actionLabel: 'Undo', onAction: () => undoRef.current() }),
    })
  }, [message, undo, showToast, dismissToast])
  const startEdit = (entry) => {
    dispatch({ type: 'edit', entry })
    focusEditor()
  }
  const cancelEdit = () => dispatch({ type: 'cancel' })
  const startRepeat = (entry) => {
    dispatch({ type: 'repeat', entry, today: campusToday() })
    focusEditor()
    requestAnimationFrame(() => document.getElementById('food-servings')?.focus())
  }
  // One tap from Recent foods: the same servings, to the meal and
  // date chosen above. Anything that would not save as-is opens the review instead.
  const quickLog = (entry) => {
    const draft = repeatFoodEntry(entry, date, meal)
    if (!meal || Object.keys(validateFoodEntry(draft, campusToday())).length) startRepeat(entry)
    else save(draft)
  }
  const remove = (entry) => {
    if (removeEntry(entry.id)) dispatch({ type: 'removed', entry })
  }
  const switchSource = (next) => dispatch({ type: 'source', source: next })
  return (
    <main className="log-food" aria-labelledby="page-title">
      {storageWarning && (
        <p className="log-food__notice" role="alert">
          {storageWarning}
        </p>
      )}
      {/* Adding food in one column, the day's log beside it on laptops, the way
          desktop diaries keep the day in view while you add (phase C). */}
      <div className="log-food__layout">
        <div className="log-food__compose">
          <section className="log-food__destination" aria-label="Meal and log date">
            <div>
              <p className="log-food__eyebrow">Your food journal</p>
              <h2>
                {editing
                  ? 'Update a logged food'
                  : repeating
                    ? 'Have it again'
                    : 'What did you eat?'}
              </h2>
            </div>
            {/* One tap per meal instead of a dropdown (docs/UX_PLAN.md, U9). */}
            <fieldset
              className="log-food__meals"
              aria-invalid={Boolean(errors.meal)}
              aria-describedby={errors.meal ? 'log-meal-error' : undefined}
            >
              <legend>Log to meal</legend>
              <div className="log-food__meal-options">
                {MEALS.map((item) => (
                  <label key={item.id}>
                    <input
                      type="radio"
                      name="log-meal"
                      value={item.id}
                      checked={meal === item.id}
                      onChange={() => dispatch({ type: 'meal', meal: item.id })}
                    />
                    <span>{item.name}</span>
                  </label>
                ))}
              </div>
              <FieldError error={errors.meal} id="log-meal-error" />
            </fieldset>
            {/* The week strip is on Home; here the day is one compact row (U9). */}
            <DayNavigator date={date} today={today} error={errors.date} onChange={changeDate} />
          </section>
          {Object.keys(errors).length > 0 && (
            <p className="log-food__error-summary" role="alert">
              {errors.dining || errors.common || 'Check the highlighted fields before saving.'}
            </p>
          )}
          {saved.storageWarning && (
            <p className="log-food__notice" role="alert">
              {saved.storageWarning}
            </p>
          )}
          {!editing && !repeating && (
            <SavedFoods
              items={saved.items}
              mealName={MEALS.find((item) => item.id === meal)?.name ?? ''}
              onLog={logSaved}
              onRemove={removeSaved}
            />
          )}
          {/* Only once there is something in it, so search comes first (U7). */}
          {!editing && !repeating && recent.length > 0 && (
            <RecentFoods
              recent={recent}
              mealName={MEALS.find((item) => item.id === meal)?.name ?? ''}
              onQuickLog={quickLog}
              onRepeat={startRepeat}
              isStarred={isStarred}
              onToggleStar={toggleStar}
            />
          )}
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
              <>
                {!editing && (
                  <QuickAddForm
                    date={date}
                    meal={meal}
                    today={today}
                    mealName={MEALS.find((item) => item.id === meal)?.name ?? ''}
                    onSave={save}
                  />
                )}
                {!editing && (
                  <BarcodeLookup
                    onFound={(food) =>
                      setPrefill({ ...food, key: `${food.barcode}-${Date.now()}` })
                    }
                  />
                )}
                {!editing && (
                  <AiFoodEstimate
                    onPick={(food) => setPrefill({ ...food, key: `ai-${food.name}-${Date.now()}` })}
                  />
                )}
                <ManualFoodForm
                  key={editing?.id ?? prefill?.key ?? 'new'}
                  prefill={editing ? null : prefill}
                  date={date}
                  meal={meal}
                  errors={errors}
                  setErrors={setFormErrors}
                  onSave={save}
                  editing={editing}
                  onCancel={cancelEdit}
                />
              </>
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
                onManual={() => switchSource('manual')}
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
                onManual={() => switchSource('manual')}
              />
            )}
          </section>
        </div>
        <FoodJournal
          key={date}
          date={date}
          dayEntries={dayEntries}
          summary={summary}
          today={today}
          previousEntries={previousEntries}
          copied={copied}
          onCopy={copyFoods}
          onSaveMeal={saveMeal}
          isStarred={isStarred}
          onToggleStar={toggleStar}
          onEdit={startEdit}
          onRemove={remove}
        />
      </div>
    </main>
  )
}

function LogFood() {
  const [params, setSearchParams] = useSearchParams()
  // A new meal, source or dining food starts a fresh form; a new day does not.
  const formParams = new URLSearchParams(params)
  formParams.delete('date')
  // Dropping ?edit= after arrival must not reset the form it opened.
  formParams.delete('edit')
  return (
    <FoodLogger key={formParams.toString()} params={params} setSearchParams={setSearchParams} />
  )
}

export default LogFood
