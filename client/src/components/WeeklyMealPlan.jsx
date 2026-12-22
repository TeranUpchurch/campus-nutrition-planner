import { useEffect, useRef, useState } from 'react'
import { campusMinute, mealIsLogged, optionTotals } from '@/data/planning'
import { formatCalories } from '@shared/foodLog'
import { formatDiningDate } from '@/data/dining'
import { mealTimeLabel } from '@/data/mealTimes'
import { noMenuReason } from '@/data/plannerView'
import { upcomingDates, weekDates } from '../../../shared/planningWeek.js'
import PlanSetup from './planner/PlanSetup'
import PlannerSettings from './PlannerSettings'
import PrintButton from '@/components/PrintButton'
import WeekSchedule from './WeekSchedule'

export default function WeeklyMealPlan({ today, planner, onOpenDay }) {
  const [view, setView] = useState('meals')
  // "Settings and notes" opens over the schedule like a menu, so it closes like
  // one: Escape (focus back on its toggle) or a tap anywhere outside it.
  const optionsMenu = useRef(null)
  const [optionsOpen, setOptionsOpen] = useState(false)
  useEffect(() => {
    if (!optionsOpen) return undefined
    const closeOutside = (event) => {
      if (!optionsMenu.current?.contains(event.target)) optionsMenu.current.open = false
    }
    document.addEventListener('pointerdown', closeOutside)
    return () => document.removeEventListener('pointerdown', closeOutside)
  }, [optionsOpen])
  const closeOptionsOnEscape = (event) => {
    if (event.key !== 'Escape' || !event.currentTarget.open) return
    event.currentTarget.open = false
    event.currentTarget.querySelector('summary').focus()
  }
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000)
    return () => clearInterval(timer)
  }, [])
  // The rolling week: today and the next six days (AGENT_NOTES 52). Earlier days of
  // this calendar week that have a saved plan are kept under "Earlier this week".
  const dates = upcomingDates(today)
  const earlierDates = weekDates(today).filter(
    (date) => date < today && planner.savedByDate[date]?.plan,
  )
  const changed = dates.some(
    (date) =>
      date >= today &&
      planner.savedByDate[date]?.plan &&
      planner.needsReviewFor(planner.savedByDate[date].plan),
  )
  const visiblePlans = Object.fromEntries(
    [...earlierDates, ...dates].map((date) => {
      const saved = planner.savedByDate[date]
      const plan = saved?.plan
      if (!plan || date < today) return [date, saved]
      const meals = plan.meals.filter((meal) => !mealIsLogged(plan, meal, planner.entries))
      return [date, { ...saved, plan: { ...plan, meals } }]
    }),
  )
  const scheduleView = view === 'schedule'
  const options = (
    <>
      <p className="planner__hint">
        Shows today and the next six days. Open a day to plan it, or plan them all at once. Each
        plan uses that date’s menu and your food log.
      </p>
      <PlanSetup planner={planner} ready={planner.weekReady} id="planner-week-setup" />
      <PlannerSettings planner={planner} />
      {planner.warning && (
        <p className="planner__notice" role="alert">
          {planner.warning}
        </p>
      )}
      {planner.message && (
        <p className="planner__notice" role="status">
          {planner.message}
        </p>
      )}
      {planner.busyDate && (
        <p className="planner__notice" role="status">
          {planner.progress || `Planning ${formatDiningDate(planner.busyDate)}…`} Completed days
          appear below.
        </p>
      )}
      {changed && (
        <p className="planner__notice">
          {planner.busy
            ? 'Updating the days affected by your latest changes.'
            : 'Some saved days need an update to reflect your latest information.'}
        </p>
      )}
    </>
  )
  const dayCard = (date) => {
    const saved = visiblePlans[date]
    const plan = saved?.plan
    const error = planner.dayErrors[date]
    const totals = plan ? optionTotals(plan.meals.flatMap((meal) => meal.foods)) : null
    const noMenu = plan ? noMenuReason(plan) : null
    if (view === 'schedule' && !error && !saved?.warning && !plan?.warnings.length) return null
    return (
      <article className="planner-week__day" key={date}>
        <div className="planner-week__heading">
          <h3>
            {formatDiningDate(date)}
            {date === today ? ' · Today' : ''}
          </h3>
          {date >= today && (
            <button className="planner__secondary" type="button" onClick={() => onOpenDay(date)}>
              View day
            </button>
          )}
        </div>
        {error && (
          <p className="planner__error" role="alert">
            {error} {plan ? 'Your saved plan is still shown.' : ''}
          </p>
        )}
        {saved?.warning && (
          <p className="planner__notice" role="alert">
            {saved.warning}
          </p>
        )}
        {!plan && view === 'meals' && (
          <p className="planner__hint">
            {date < today ? 'No saved plan for this day.' : 'No plan yet.'}
          </p>
        )}
        {plan && view === 'meals' && (
          <>
            {!noMenu && (
              <p className="planner__hint">
                {plan.mode === 'claude' ? 'Claude-assisted' : 'Menu-based'} ·{' '}
                {totals.knownCounts.calories
                  ? formatCalories(totals.totals.calories) + ' known kcal planned'
                  : 'Calories not published'}
                {date >= today && planner.needsReviewFor(plan) ? ' · Update needed' : ''}
              </p>
            )}
            {!plan.meals.length && (
              <p className="planner__notice">
                {noMenu ? noMenu.title : 'No meals to show for this date.'}
              </p>
            )}
            {plan.meals.map((meal) => (
              <div className="planner-week__meal" key={meal.id}>
                <div>
                  <strong>{meal.name}</strong>
                  <span>{mealTimeLabel(meal)}</span>
                </div>
                <p>
                  {meal.foods
                    .map(({ food, servings }) => food.name + ' (' + servings + ' ×)')
                    .join(' · ')}
                </p>
                {meal.timingStatus === 'conflict' && (
                  <p className="planner__error">
                    Schedule conflict: no free eating time remains during service.
                  </p>
                )}
                {meal.timingStatus === 'short' && (
                  <p className="planner__hint">Only shorter free portions are available.</p>
                )}
                {meal.timingStatus === 'split' && (
                  <p className="planner__hint">Eating time is split around your events.</p>
                )}
              </div>
            ))}
            {plan.notice && <p className="planner__hint">{plan.notice}</p>}
          </>
        )}
        {plan?.warnings.length > 0 && (
          <details className="planner__notes" open={!plan.meals.length || undefined}>
            <summary>Plan notes ({plan.warnings.length})</summary>
            <ul>
              {plan.warnings.map((warning, index) => (
                <li key={index}>{warning}</li>
              ))}
            </ul>
          </details>
        )}
      </article>
    )
  }
  const planDays = (
    <div className="planner-week">
      {dates.map(dayCard)}
      {view === 'meals' && earlierDates.length > 0 && (
        <details className="planner-week__earlier">
          <summary>Earlier this week ({earlierDates.length})</summary>
          {earlierDates.map(dayCard)}
        </details>
      )}
    </div>
  )
  const heading = (
    <div className="planner__heading">
      <div>
        <p className="planner__eyebrow">A week at a glance</p>
        <h2 id="weekly-planner-heading">Your weekly dining plan</h2>
        <p>
          {formatDiningDate(dates[0])} – {formatDiningDate(dates[6])}
        </p>
      </div>
      <div className="planner-meal__actions">
        <button
          type="button"
          className="planner__primary"
          disabled={!planner.weekReady || planner.busy}
          onClick={planner.generateWeek}
        >
          {planner.busy
            ? 'Updating plans…'
            : planner.weekMissing
              ? 'Plan all 7 days'
              : 'Refresh all 7 days'}
        </button>
        {planner.busy && (
          <button type="button" className="planner__secondary" onClick={planner.cancel}>
            Stop
          </button>
        )}
        <PrintButton disabled={planner.busy} />
      </div>
    </div>
  )
  return (
    <section
      className={'planner planner--weekly' + (scheduleView ? ' planner--schedule' : '')}
      aria-labelledby={scheduleView ? undefined : 'weekly-planner-heading'}
      aria-label={scheduleView ? 'Weekly dining plan' : undefined}
      aria-busy={planner.busy}
    >
      {!scheduleView && (
        <>
          {heading}
          {options}
        </>
      )}
      <div className="planner__weekly-toolbar">
        <div className="planner__views" role="group" aria-label="Weekly plan display">
          <button type="button" aria-pressed={!scheduleView} onClick={() => setView('meals')}>
            Meals
          </button>
          <button type="button" aria-pressed={scheduleView} onClick={() => setView('schedule')}>
            Schedule
          </button>
        </div>
        {scheduleView && (
          <details
            className="week-schedule__options"
            ref={optionsMenu}
            onToggle={(event) => setOptionsOpen(event.currentTarget.open)}
            onKeyDown={closeOptionsOnEscape}
          >
            <summary>Settings and notes</summary>
            <div className="week-schedule__options-content">
              {heading}
              {options}
              {planDays}
            </div>
          </details>
        )}
      </div>
      {scheduleView ? (
        <WeekSchedule
          dates={dates}
          savedByDate={visiblePlans}
          events={planner.events}
          settings={planner.settings}
          today={today}
          minute={campusMinute(now, planner.timezone)}
          onOpenDay={onOpenDay}
        />
      ) : (
        planDays
      )}
    </section>
  )
}
