import { useState } from 'react'
import { Outlet, useOutletContext } from 'react-router-dom'
import NutritionPlanner from '@/components/NutritionPlanner'
import { useCampusToday } from '@/hooks/useCampusToday'
import { useMealPlan } from '@/hooks/useMealPlan'

function MealPlanSession({ today }) {
  const [view, setView] = useState('today')
  const [selectedDate, setSelectedDate] = useState(today)
  const activeDate = view === 'day' ? selectedDate : today
  const planner = useMealPlan(activeDate, today)
  const openDay = (day) => {
    setSelectedDate(day)
    setView('day')
  }

  return <Outlet context={{ today, activeDate, planner, view, setView, openDay }} />
}

// Keep automatic generation running while navigating between the dashboard and the planner.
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
