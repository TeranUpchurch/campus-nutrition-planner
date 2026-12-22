import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import AppIcon from '@/components/AppIcon'
import PrintButton from '@/components/PrintButton'
import PlannerSettings from '@/components/PlannerSettings'
import SkeletonCards from '@/components/SkeletonCards'
import { useSlowFlag } from '@/hooks/useSlowFlag'
import { projectedNutrition } from '@/data/planning'
import { noMenuReason, planMinute, planSourceUrl } from '@/data/plannerView'
import { formatDiningDate } from '@/data/dining'
import { ROUTES } from '@/utils/navigation'
import { upcomingDates } from '../../../../shared/planningWeek.js'
import PlannedMeal from './PlannedMeal'
import PlanSetup from './PlanSetup'
import ProjectedDay from './ProjectedDay'

/** One day's plan: status, settings, the projected day and each planned meal. */
export default function DailyMealPlan({ date, today, planner, onOpenDay }) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000)
    return () => clearInterval(timer)
  }, [])
  const minute = planMinute(date, today, now, planner.plan?.menu.timezone || planner.timezone)
  const projection = planner.plan ? projectedNutrition(planner.plan, planner.entries, minute) : null
  const slow = useSlowFlag(planner.busy, 8000)
  const noMenu = planner.plan ? noMenuReason(planner.plan) : null
  return (
    <section className="planner" aria-labelledby="planner-heading" aria-busy={planner.busyForDay}>
      <div className="planner__heading">
        <div>
          <p className="planner__eyebrow">Dining hall first</p>
          <h2 id="planner-heading">Your dining plan</h2>
          <p>Real campus foods, planned around your goals and your day.</p>
        </div>
        <div className="planner-meal__actions">
          <button
            type="button"
            className="planner__primary"
            disabled={planner.busy || !planner.ready}
            aria-describedby={planner.ready ? undefined : 'planner-not-ready'}
            onClick={planner.generate}
          >
            <AppIcon name="dining" size={18} />
            {planner.busyForDay
              ? 'Updating this day…'
              : planner.plan
                ? 'Refresh this day'
                : 'Make my plan'}
          </button>
          {planner.busy && (
            <button type="button" className="planner__secondary" onClick={planner.cancel}>
              Stop
            </button>
          )}
          <PrintButton disabled={!planner.plan || planner.busy} />
        </div>
      </div>
      {/* Right under the disabled button, not below the settings (walkthrough H11). */}
      <PlanSetup planner={planner} ready={planner.ready} id="planner-not-ready" />
      {date !== today && (
        <p className="planner__notice">
          {formatDiningDate(date)} · Future meals are suggestions; you can log them on that date.
        </p>
      )}
      <PlannerSettings planner={planner} />
      {planner.warning && (
        <p className="planner__notice" role="alert">
          {planner.warning}
        </p>
      )}
      {planner.error && (
        <div className="planner__error" role="alert">
          <p>{planner.error}</p>
          {planner.ready && !planner.busy && (
            <button type="button" className="planner__secondary" onClick={planner.generate}>
              Try again
            </button>
          )}
        </div>
      )}
      {planner.message && (
        <p className="planner__notice" role="status">
          {planner.message}
        </p>
      )}
      {planner.needsReview && (
        <p className="planner__notice" role="status">
          {planner.busyForDay
            ? 'Updating the remaining meals with your latest information.'
            : 'Your intake, preferences, schedule, or menu has changed. The saved plan needs an update.'}
        </p>
      )}
      {planner.busy && (
        <p className="planner__hint" role="status">
          {planner.busyForDay
            ? 'Checking menus, dietary labels, and available eating times…'
            : 'Updating another day in your weekly plan…'}
          {slow && ' This is taking longer than usual. You can wait, or press Stop and try again.'}
        </p>
      )}
      {!planner.plan && planner.busyForDay && (
        <SkeletonCards count={3} className="planner__skeleton" />
      )}
      {!planner.plan && !planner.busyForDay && (
        <div className="planner__empty">
          <span className="planner__empty-icon">
            <AppIcon name="dining" size={27} />
          </span>
          <h3>A little less deciding. A little more enjoying.</h3>
          <p>Your plan uses the campus menu, your schedule, and what you’ve logged.</p>
        </div>
      )}
      {planner.plan && (
        <>
          <div className="planner__meta">
            <span className="planner__badge">
              {planner.plan.mode === 'claude' ? 'Claude-assisted' : 'Menu-based plan'}
            </span>
            <span>{formatDiningDate(date)}</span>
            {planSourceUrl(planner.plan) && (
              <a href={planSourceUrl(planner.plan)} target="_blank" rel="noreferrer">
                Official dining menu ↗
              </a>
            )}
          </div>
          {planner.plan.notice && <p className="planner__hint">{planner.plan.notice}</p>}
          {planner.menuState === 'unavailable' && (
            <p className="planner__notice">
              The saved menu could not be checked for changes. Verify current availability with
              dining staff.
            </p>
          )}
          {/* Nothing to add to what is logged, and Today already shows that. */}
          {projection && !noMenu && (
            <ProjectedDay projection={projection} goals={planner.plan.goals} />
          )}
          {noMenu && !planner.busyForDay && (
            <div className="planner__next-day">
              <p>
                <strong>{noMenu.title}</strong> {noMenu.detail} You can still log what you eat.
              </p>
              <Link className="planner__secondary" to={`${ROUTES.LOG}?source=common`}>
                Log food
              </Link>
            </div>
          )}
          {date === today && !noMenu && !planner.plan.meals.length && !planner.busy && (
            // Late in the day nothing may be left to plan (AGENT_NOTES 51): offer tomorrow.
            <div className="planner__next-day">
              <p>
                <strong>Nothing left to plan for today.</strong> Meal service may have ended, or
                your schedule has no free time left.
              </p>
              <button
                type="button"
                className="planner__primary"
                onClick={() => onOpenDay(upcomingDates(today, 2)[1])}
              >
                Plan tomorrow
              </button>
            </div>
          )}
          <div className="planner__meals">
            {planner.plan.meals.map((meal) => (
              <PlannedMeal
                key={planner.plan.id + ':' + meal.id + ':' + meal.optionId}
                meal={meal}
                planner={planner}
                minute={minute}
              />
            ))}
          </div>
          {planner.plan.warnings.length > 0 && (
            <details className="planner__notes" open={!planner.plan.meals.length || undefined}>
              <summary>Plan notes ({planner.plan.warnings.length})</summary>
              <ul>
                {planner.plan.warnings.map((warning, index) => (
                  <li key={index}>{warning}</li>
                ))}
              </ul>
            </details>
          )}
          <p className="planner__hint">
            {planner.savedLocally ? 'Saved in this browser' : 'Not saved in this browser'} · Adjust
            actual portions before logging · <Link to={ROUTES.DINING}>Browse campus dining</Link>
          </p>
        </>
      )}
    </section>
  )
}
