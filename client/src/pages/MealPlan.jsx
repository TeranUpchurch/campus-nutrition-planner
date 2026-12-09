import { useState } from 'react'
import { Outlet, useLocation, useOutletContext } from 'react-router-dom'
import NutritionPlanner from '@/components/NutritionPlanner'
import { useCampusToday } from '@/hooks/useCampusToday'
import { useMealPlan } from '@/hooks/useMealPlan'
import { ROUTES } from '@/utils/navigation'

function MealPlanSession({ today }) {
  const [view, setView] = useState('today')
  const [selectedDate, setSelectedDate] = useState(today)
  const activeDate = view === 'day' ? selectedDate : today
  // Plans are made automatically only on the Meal Plan page, for the day being
  // viewed. The Dashboard shows no plan, so it never starts planning (plan task R6).
  const { pathname } = useLocation()
  const automatic = (pathname.replace(/\/+$/, '') || '/') === ROUTES.MEAL_PLAN
  const planner = useMealPlan(activeDate, today, { automatic })
  const openDay = (day) => {
    setSelectedDate(day)
    setView('day')
  }

  return <Outlet context={{ today, activeDate, planner, view, setView, openDay }} />
}

// Shared by the Dashboard and Meal Plan so plan state survives moving between them.
export function MealPlanLayout() {
  const today = useCampusToday()
  return <MealPlanSession key={today} today={today} />
}

export default function MealPlan() {
  const { today, activeDate, planner, view, setView, openDay } = useOutletContext()
  return (
    <main className="meal-plan" aria-labelledby="page-title">
      <NutritionPlanner
        date={today}
        activeDate={activeDate}
        planner={planner}
        view={view}
        setView={setView}
        openDay={openDay}
      />
    </main>
  )
}
