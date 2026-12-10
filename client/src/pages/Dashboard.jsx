import { useMemo } from 'react'
import { Link, useOutletContext, useSearchParams } from 'react-router-dom'
import AppIcon from '@/components/AppIcon'
import DayNavigator from '@/components/DayNavigator'
import WaterTracker from '@/components/WaterTracker'
import MealCard from '@/components/MealCard'
import NutritionStat from '@/components/NutritionStat'
import MicronutrientSection from '@/components/MicronutrientSection'
import ProfileSummary from '@/components/ProfileSummary'
import GetStarted from '@/components/GetStarted'
import { MEALS, entriesForDate, summarizeFoodLog } from '@/data/foodLog'
import { useFoodLog } from '@/hooks/useFoodLog'
import { useProfile } from '@/hooks/useProfile'
import { isProfileComplete } from '@/data/profile'
import { loggingMessage } from '@/data/streaks'
import { exerciseTotals } from '@/data/exercise'
import { useExercise } from '@/hooks/useExercise'
import { useNotes } from '@/hooks/useNotes'
import { exerciseTotalText } from '@/components/logFood/exerciseText'
import { foodCountsByDay, isLoggableDay, logDayFromParam, shortDayName } from '@/data/logDay'
import { buildMacroSections, buildNutrientSections } from '@/data/nutrients'
import { personalizedGoals } from '@/data/requirements'
import { ROUTES } from '@/utils/navigation'
import './Dashboard.css'
import { t } from '@/i18n'

function Dashboard() {
  const { profile } = useProfile()
  const profileComplete = isProfileComplete(profile)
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
  return (
    <main className="dashboard" aria-labelledby="page-title">
      <div className="dashboard__overview-heading">
        <h2>Daily overview</h2>
        <span className="dashboard__sample">
          {t('count.foodsLogged', { count: dayEntries.length })}
        </span>
      </div>
      {isToday && <GetStarted />}
      <div className="dashboard__day-row">
        <section className="dashboard__day" aria-label={t('dashboard.dayRegion')}>
          <DayNavigator
            id="dashboard-date"
            label={t('logDay.dashboardLabel')}
            date={date}
            today={today}
            onChange={changeDay}
            foodCounts={foodCounts}
          />
        </section>
        <WaterTracker date={date} today={today} id="dashboard-water" />
      </div>
      {isToday && logging && (
        <p className="dashboard__streak">
          <AppIcon name="leaf" size={16} />
          {logging.kind === 'welcome'
            ? t('streak.welcome')
            : logging.loggedToday
              ? t('streak.run', { count: logging.days })
              : t('streak.runThroughYesterday', { count: logging.days })}
        </p>
      )}
      {activity.count > 0 && (
        <p className="dashboard__streak">
          <AppIcon name="activity" size={16} />
          <span>
            {t('dashboard.activity', { total: exerciseTotalText(activity) })} {t('exercise.note')}
          </span>
        </p>
      )}
      {notes[date] && (
        <p className="dashboard__streak dashboard__note">
          <AppIcon name="log" size={16} />
          <span>
            <span className="dashboard__note-label">{t('dashboard.note')}</span> {notes[date]}{' '}
            <Link to={`${ROUTES.LOG}?date=${date}`}>{t('dashboard.editNote')}</Link>
          </span>
        </p>
      )}
      {storageWarning && (
        <p className="dashboard__intake-note" role="alert">
          {storageWarning}
        </p>
      )}
      {/* The totals, their note and where to go next, as one block (U23). */}
      <div className="dashboard__totals">
        <section className="dashboard__stats" aria-label="Daily calories and macronutrients">
          {macroItems.map((item) => (
            <NutritionStat key={item.id} item={item} />
          ))}
        </section>
        <div className="dashboard__totals-footer">
          {dayEntries.length > 0 && (
            <p className="dashboard__intake-note">
              {isToday ? t('dashboard.totalsNoteToday') : t('dashboard.totalsNoteDay', { day })}
            </p>
          )}
          <nav className="dashboard__totals-links" aria-label={t('dashboard.totalsLinks')}>
            <Link to={ROUTES.PROFILE}>
              Your targets <AppIcon name="arrow" size={15} />
            </Link>
            <Link to={ROUTES.TRENDS}>
              {t('dashboard.trendsLink')} <AppIcon name="arrow" size={15} />
            </Link>
          </nav>
        </div>
      </div>
      <div className="dashboard__main">
        <section className="dashboard__meal-panel" aria-labelledby="meals-heading">
          <div className="dashboard__panel-heading">
            <h2 id="meals-heading">
              {isToday ? t('dashboard.mealsToday') : t('dashboard.mealsDay', { day })}
            </h2>
            <Link to={isToday ? ROUTES.LOG : `${ROUTES.LOG}?date=${date}`}>
              Log food <AppIcon name="arrow" size={15} />
            </Link>
          </div>
          <p className="dashboard__panel-note">
            {isToday ? t('dashboard.mealsNoteToday') : t('dashboard.mealsNoteDay', { day })}
          </p>
          <div className="dashboard__meals">
            {MEALS.map((meal) => (
              <MealCard
                key={meal.id}
                date={isToday ? undefined : date}
                meal={{
                  ...meal,
                  foods: dayEntries
                    .filter((entry) => entry.meal === meal.id)
                    .map(
                      (entry) =>
                        `${entry.name} · ${t('count.servings', { count: entry.servings })}`,
                    ),
                }}
              />
            ))}
          </div>
          <Link to={ROUTES.MEAL_PLAN} className="dashboard__browse">
            <span>View meal plan</span>
            <AppIcon name="arrow" size={18} />
          </Link>
          <Link to={ROUTES.DINING} className="dashboard__browse">
            <span>Find something on campus</span>
            <AppIcon name="arrow" size={18} />
          </Link>
        </section>
      </div>
      {/* Once Get started is done; until then it asks for the same details (U3). */}
      {(!isToday || profileComplete) && <ProfileSummary profile={profile} />}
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

export default Dashboard
