import WeeklyMealPlan from './WeeklyMealPlan'
import DailyMealPlan from './planner/DailyMealPlan'
import './NutritionPlanner.css'

/** Meal Plan: today, the next 7 days, or one opened day. */
export default function NutritionPlanner({ date, activeDate, planner, view, setView, openDay }) {
  return (
    <div className="nutrition-planner">
      <div className="planner__views" role="group" aria-label="Meal plan period">
        <button type="button" aria-pressed={view === 'today'} onClick={() => setView('today')}>
          Today
        </button>
        <button type="button" aria-pressed={view !== 'today'} onClick={() => setView('week')}>
          Next 7 days
        </button>
      </div>
      {view === 'week' ? (
        <WeeklyMealPlan today={date} planner={planner} onOpenDay={openDay} />
      ) : (
        <>
          {view === 'day' && (
            <button
              className="planner__secondary planner__back"
              type="button"
              onClick={() => setView('week')}
            >
              ← Back to week
            </button>
          )}
          <DailyMealPlan
            key={activeDate}
            date={activeDate}
            today={date}
            planner={planner}
            onOpenDay={openDay}
          />
        </>
      )}
    </div>
  )
}
