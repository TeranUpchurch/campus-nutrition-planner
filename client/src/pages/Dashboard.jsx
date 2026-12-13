import { useMemo } from 'react'
import { Link, useOutletContext, useSearchParams } from 'react-router-dom'
import AppIcon from '@/components/AppIcon'
import DayNavigator from '@/components/DayNavigator'
import WaterTracker from '@/components/WaterTracker'
import WeekGlance from '@/components/WeekGlance'
import MealCard from '@/components/MealCard'
import NutritionSummary from '@/components/NutritionSummary'
import MicronutrientSection from '@/components/MicronutrientSection'
import GetStarted from '@/components/GetStarted'
import { MEALS, entriesForDate, summarizeFoodLog } from '@shared/foodLog'
import { useFoodLog } from '@/hooks/useFoodLog'
import { useProfile } from '@/hooks/useProfile'
import { loggingMessage } from '@/data/streaks'
import { exerciseTotals } from '@shared/exercise'
import { useExercise } from '@/hooks/useExercise'
import { useNotes } from '@/hooks/useNotes'
import { exerciseTotalText } from '@/components/logFood/exerciseText'
import { foodCountsByDay, isLoggableDay, logDayFromParam, shortDayName } from '@/data/logDay'
import { buildMacroSections, buildNutrientSections } from '@shared/nutrients'
import { personalizedGoals } from '@shared/requirements'
import { ROUTES } from '@/utils/navigation'
import { todayTimezone } from '@/data/dining'
import { formatNumber } from '@shared/locale'
import './Dashboard.css'

function Dashboard() {
  const { profile } = useProfile()
  const { entries, storageWarning } = useFoodLog()
  const { today } = useOutletContext()
  // Any past day can be reviewed (plan task M3). The day lives in the address
  // (`/?date=2026-12-05`), replaced rather than pushed; today is the default.
  const [params, setParams] = useSearchParams()
  const paramDate = params.get('date')
  const date = useMemo(() => logDayFromParam(paramDate, today), [paramDate, today])
  const { notes } = useNotes()
  const isToday = date === today
  const changeDay = (next) => {
    if (!isLoggableDay(next, today)) return
    setParams(
      (current) => {
        const updated = new URLSearchParams(current)
        if (next === today) updated.delete('date')
        else updated.set('date', next)
        return updated
      },
      { replace: true },
    )
  }
  const foodCounts = useMemo(() => foodCountsByDay(entries), [entries])
  const { items: activities } = useExercise()
  const activity = exerciseTotals(activities, date)
  // Shown for today only; never anything about a run that ended (plan task M12).
  const logging = useMemo(() => loggingMessage(entries, today), [entries, today])
  const day = shortDayName(date, today)
  const dayEntries = useMemo(() => entriesForDate(entries, date), [entries, date])
  const summary = useMemo(() => summarizeFoodLog(dayEntries), [dayEntries])
  const markKnown = (sections) =>
    sections.map((section) => ({
      ...section,
      items: section.items.map((item) => ({
        ...item,
        known: summary.count === 0 || Boolean(summary.knownCounts[item.id]),
      })),
    }))
  const macroSections = useMemo(
    () => buildMacroSections(summary.totals, profile, personalizedGoals),
    [profile, summary],
  )
  const macroItems = useMemo(
    () =>
      macroSections
        .flatMap((section) => section.items)
        .map((item) => ({
          ...item,
          known: summary.count === 0 || Boolean(summary.knownCounts[item.id]),
        })),
    [macroSections, summary],
  )
  const microSections = useMemo(
    () => buildNutrientSections(summary.totals, profile, undefined, personalizedGoals),
    [profile, summary],
  )
  const nutrientCount = microSections.reduce((count, section) => count + section.items.length, 0)
  const mealCalories = useMemo(() => {
    const totals = {}
    for (const meal of MEALS) {
      const mealSummary = summarizeFoodLog(dayEntries.filter((entry) => entry.meal === meal.id))
      totals[meal.id] = mealSummary.knownCounts.calories ? mealSummary.totals.calories : null
    }
    return totals
  }, [dayEntries])
  const insights = [
    isToday && logging && (
      <p key="streak" className="dashboard__streak">
        <AppIcon name="leaf" size={16} />
        {logging.kind === 'welcome'
          ? 'Welcome back. It is good to see you here again.'
          : logging.loggedToday
            ? logging.days === 1
              ? `You have logged food ${formatNumber(logging.days)} day in a row.`
              : `You have logged food ${formatNumber(logging.days)} days in a row.`
            : logging.days === 1
              ? `You logged food ${formatNumber(logging.days)} day in a row, through yesterday.`
              : `You logged food ${formatNumber(logging.days)} days in a row, through yesterday.`}
      </p>
    ),
    activity.count > 0 && (
      <p key="activity" className="dashboard__streak">
        <AppIcon name="activity" size={16} />
        <span>
          {`Activity on this day: ${exerciseTotalText(activity)}.`}{' '}
          {'Calories burned are shown for information and are not added to your daily target.'}
        </span>
      </p>
    ),
    notes[date] && (
      <p key="note" className="dashboard__streak dashboard__note">
        <AppIcon name="log" size={16} />
        <span>
          <span className="dashboard__note-label">{'Your note:'}</span> {notes[date]}{' '}
          <Link to={`${ROUTES.LOG}?date=${date}`}>{'Edit note'}</Link>
        </span>
      </p>
    ),
  ].filter(Boolean)
  return (
    <main className="dashboard" aria-labelledby="page-title">
      {/* The greeting, then the day: what leading trackers open on (phase B). */}
      <div className="dashboard__overview-heading">
        <h2>{isToday ? greeting() : day}</h2>
        <span className="dashboard__sample">
          {dayEntries.length === 1
            ? `${formatNumber(dayEntries.length)} food logged`
            : `${formatNumber(dayEntries.length)} foods logged`}
        </span>
      </div>
      <section className="dashboard__day" aria-label={'Day shown'}>
        <DayNavigator
          id="dashboard-date"
          label={'Day'}
          date={date}
          today={today}
          onChange={changeDay}
          foodCounts={foodCounts}
        />
      </section>
      {isToday && <GetStarted />}
      {storageWarning && (
        <p className="dashboard__intake-note" role="alert">
          {storageWarning}
        </p>
      )}
      <div className="dashboard__grid">
        <div className="dashboard__primary">
          <div className="dashboard__totals">
            <NutritionSummary
              items={macroItems}
              label="Daily calories and macronutrients"
              remaining={isToday}
            />
            {dayEntries.length > 0 && (
              <p className="dashboard__intake-note">
                {isToday
                  ? "Totals include known nutrition from today's food log. Unlisted amounts are excluded."
                  : `Totals include known nutrition from the food log for ${day}. Unlisted amounts are excluded.`}
              </p>
            )}
          </div>
          <section className="dashboard__meal-panel" aria-labelledby="meals-heading">
            <div className="dashboard__panel-heading">
              <h2 id="meals-heading">{isToday ? "Today's meals" : `Meals, ${day}`}</h2>
              <Link to={isToday ? ROUTES.LOG : `${ROUTES.LOG}?date=${date}`}>
                Log food <AppIcon name="arrow" size={15} />
              </Link>
            </div>
            <p className="dashboard__panel-note">
              {isToday ? "Foods you've logged today" : `Foods you logged on ${day}`}
            </p>
            <div className="dashboard__meals">
              {MEALS.map((meal) => (
                <MealCard
                  key={meal.id}
                  date={isToday ? undefined : date}
                  calories={mealCalories[meal.id]}
                  meal={{
                    ...meal,
                    foods: dayEntries
                      .filter((entry) => entry.meal === meal.id)
                      .map(
                        (entry) =>
                          `${entry.name} · ${entry.servings === 1 ? `${formatNumber(entry.servings)} serving` : `${formatNumber(entry.servings)} servings`}`,
                      ),
                  }}
                />
              ))}
            </div>
          </section>
        </div>
        <div className="dashboard__aside">
          <WaterTracker date={date} today={today} id="dashboard-water" />
          <WeekGlance
            entries={entries}
            date={date}
            today={today}
            target={macroItems.find((item) => item.id === 'calories')?.goal}
          />
          {insights.length > 0 && <div className="dashboard__insights">{insights}</div>}
          <nav className="dashboard__shortcuts" aria-label={'Shortcuts'}>
            <h2 className="dashboard__shortcuts-title">{'Shortcuts'}</h2>
            <Link to={ROUTES.PROFILE}>
              <AppIcon name="profile" size={18} />
              <span>Your targets</span>
              <AppIcon name="chevronRight" size={16} />
            </Link>
            <Link to={ROUTES.TRENDS}>
              <AppIcon name="trends" size={18} />
              <span>{'See your 7- and 30-day trends'}</span>
              <AppIcon name="chevronRight" size={16} />
            </Link>
            <Link to={ROUTES.MEAL_PLAN}>
              <AppIcon name="apple" size={18} />
              <span>View meal plan</span>
              <AppIcon name="chevronRight" size={16} />
            </Link>
            <Link to={ROUTES.DINING}>
              <AppIcon name="dining" size={18} />
              <span>Find something on campus</span>
              <AppIcon name="chevronRight" size={16} />
            </Link>
            <Link to={ROUTES.WEIGHT}>
              <AppIcon name="weight" size={18} />
              <span>Weight log</span>
              <AppIcon name="chevronRight" size={16} />
            </Link>
          </nav>
        </div>
      </div>
      {/* Zeros on an empty day say nothing (U4). */}
      {dayEntries.length > 0 && (
        <section className="dashboard__micros" aria-labelledby="micronutrients-heading">
          <div className="dashboard__micros-heading">
            <div>
              <h2 id="micronutrients-heading">Micronutrients</h2>
              <p>A closer look at your vitamins and minerals</p>
            </div>
            <span>{nutrientCount} nutrients</span>
          </div>
          <MicronutrientSection sections={markKnown(microSections)} defaultOpen={false} />
        </section>
      )}
    </main>
  )
}

/** "Good morning" and so on, by the campus clock (the day itself is campus time too). */
function greeting(now = new Date()) {
  const hour = Number(
    new Intl.DateTimeFormat('en-US', {
      hour: 'numeric',
      hourCycle: 'h23',
      timeZone: todayTimezone(),
    }).format(now),
  )
  if (hour < 5 || hour >= 17) return 'Good evening'
  if (hour < 12) return 'Good morning'
  return 'Good afternoon'
}

export default Dashboard
