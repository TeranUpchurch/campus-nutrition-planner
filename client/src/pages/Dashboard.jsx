import { useMemo } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import AppIcon from '@/components/AppIcon'
import MealCard from '@/components/MealCard'
import MicronutrientSection from '@/components/MicronutrientSection'
import NutritionSummary from '@/components/NutritionSummary'
import ProfileSummary from '@/components/ProfileSummary'
import { MEALS, entriesForDate, formatAmount, summarizeFoodLog } from '@/data/foodLog'
import { useFoodLog } from '@/hooks/useFoodLog'
import { useProfile } from '@/hooks/useProfile'
import { buildMacroSections, buildNutrientSections, getProgressFraction } from '@/data/nutrients'
import { personalizedGoals } from '@/data/requirements'
import { ROUTES } from '@/utils/navigation'
import './Dashboard.css'

const STAT_ICONS = { calories: 'flame', protein: 'protein', carbs: 'grain', fat: 'drop' }

function NutritionStat({ item }) {
  const fraction = getProgressFraction(item.value, item.goal)
  const percent =
    item.known && Number.isFinite(item.goal) && item.goal > 0
      ? Math.round((item.value / item.goal) * 100)
      : null
  return (
    <article
      className={`dashboard__stat dashboard__stat--${item.id}`}
      aria-label={`${item.label} overview`}
    >
      <div className="dashboard__stat-heading">
        <span className="dashboard__stat-icon">
          <AppIcon name={STAT_ICONS[item.id]} size={19} />
        </span>
        <h2>{item.label}</h2>
      </div>
      <p className="dashboard__stat-value">
        {item.known ? formatAmount(item.value) : '—'}
        <span>{item.unit}</span>
      </p>
      <div className="dashboard__stat-footer">
        <span>
          of {item.goal?.toLocaleString() ?? '-'} {item.unit}
        </span>
        {percent !== null && <span className="dashboard__stat-percent">{percent}%</span>}
      </div>
      <div className="dashboard__stat-meter" aria-hidden="true">
        <span style={{ width: `${fraction * 100}%` }} />
      </div>
    </article>
  )
}

function Dashboard() {
  const { profile } = useProfile()
  const { entries, storageWarning } = useFoodLog()
  const { today: date } = useOutletContext()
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
          {dayEntries.length} {dayEntries.length === 1 ? 'food logged' : 'foods logged'}
        </span>
      </div>
      {storageWarning && (
        <p className="dashboard__intake-note" role="alert">
          {storageWarning}
        </p>
      )}
      <section className="dashboard__stats" aria-label="Daily calories and macronutrients">
        {macroItems.map((item) => (
          <NutritionStat key={item.id} item={item} />
        ))}
      </section>
      {dayEntries.length > 0 && (
        <p className="dashboard__intake-note">
          Totals include known nutrition from today's food log. Unlisted amounts are excluded.
        </p>
      )}
      <ProfileSummary profile={profile} />
      <div className="dashboard__main">
        <section className="dashboard__meal-panel" aria-labelledby="meals-heading">
          <div className="dashboard__panel-heading">
            <h2 id="meals-heading">Today's meals</h2>
            <Link to={ROUTES.LOG}>
              Log food <AppIcon name="arrow" size={15} />
            </Link>
          </div>
          <p className="dashboard__panel-note">Foods you've logged today</p>
          <div className="dashboard__meals">
            {MEALS.map((meal) => (
              <MealCard
                key={meal.id}
                meal={{
                  ...meal,
                  foods: dayEntries
                    .filter((entry) => entry.meal === meal.id)
                    .map(
                      (entry) =>
                        `${entry.name} · ${formatAmount(entry.servings)} ${entry.servings === 1 ? 'serving' : 'servings'}`,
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
        <section className="dashboard__nutrition-panel" aria-labelledby="nutrition-heading">
          <div className="dashboard__panel-heading">
            <h2 id="nutrition-heading">Daily nutrition</h2>
            <Link to={ROUTES.PROFILE}>
              Your targets <AppIcon name="arrow" size={15} />
            </Link>
          </div>
          <NutritionSummary items={macroItems} />
        </section>
      </div>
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
    </main>
  )
}

export default Dashboard
