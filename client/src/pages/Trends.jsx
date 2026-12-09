import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import AppIcon from '@/components/AppIcon'
import CaloriesChart from '@/components/CaloriesChart'
import MicronutrientSection from '@/components/MicronutrientSection'
import NutritionStat from '@/components/NutritionStat'
import { MAIN_NUTRIENTS, formatAmount, formatCalories } from '@/data/foodLog'
import { shortDayName } from '@/data/logDay'
import { buildMacroSections, buildNutrientSections } from '@/data/nutrients'
import { personalizedGoals } from '@/data/requirements'
import {
  TREND_RANGES,
  activitySummary,
  averageDays,
  dailySummaries,
  trendDates,
  trendRange,
  waterSummary,
} from '@/data/trends'
import { CUP_ML } from '@/data/water'
import { exerciseTotalText } from '@/components/logFood/exerciseText'
import { useExercise } from '@/hooks/useExercise'
import { useWater } from '@/hooks/useWater'
import { useCampusToday } from '@/hooks/useCampusToday'
import { useFoodLog } from '@/hooks/useFoodLog'
import { useProfile } from '@/hooks/useProfile'
import { ROUTES } from '@/utils/navigation'
import './Trends.css'
import { t } from '@/i18n'

/**
 * The nutrition report (plan task M6): averages over the last 7 or 30 days, a
 * chart of calories per day, and every nutrient's average against its target.
 * Only days with food logged count; nothing here judges a day, it only sums.
 */
export default function Trends() {
  const today = useCampusToday()
  const { entries } = useFoodLog()
  const { profile } = useProfile()
  const [params, setParams] = useSearchParams()
  const range = trendRange(params.get('days'))
  const days = useMemo(
    () => dailySummaries(entries, trendDates(today, range)),
    [entries, today, range],
  )
  const { loggedDays, averages, knownDays } = useMemo(() => averageDays(days), [days])
  // Water and activity over the same range (no goals: plan tasks M8, M11).
  const { days: waterDays } = useWater()
  const { items: activities } = useExercise()
  const rangeDates = days.map((day) => day.date)
  const water = waterSummary(waterDays, rangeDates)
  const activity = activitySummary(activities, rangeDates)
  const known = (item) => Boolean(knownDays[item.id])
  const macros = buildMacroSections(averages, profile, personalizedGoals)
    .flatMap((section) => section.items)
    .map((item) => ({ ...item, known: known(item) }))
  const micros = buildNutrientSections(averages, profile, undefined, personalizedGoals).map(
    (section) => ({
      ...section,
      items: section.items.map((item) => ({ ...item, known: known(item) })),
    }),
  )
  const calorieTarget = macros.find((item) => item.id === 'calories')?.goal
  const chooseRange = (next) =>
    setParams(
      (current) => {
        const updated = new URLSearchParams(current)
        if (next === TREND_RANGES[0]) updated.delete('days')
        else updated.set('days', String(next))
        return updated
      },
      { replace: true },
    )
  return (
    <main className="trends" aria-labelledby="page-title">
      <div className="trends__toolbar">
        <div className="trends__range" role="group" aria-label={t('trends.range')}>
          {TREND_RANGES.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={range === option}
              onClick={() => chooseRange(option)}
            >
              {t('trends.lastDays', { count: option })}
            </button>
          ))}
        </div>
        <p className="trends__logged" aria-live="polite">
          {t('trends.loggedDays', { count: loggedDays, days: range })}
        </p>
      </div>
      {loggedDays === 0 ? (
        <section className="trends__empty">
          <span>
            <AppIcon name="log" size={27} />
          </span>
          <h2>{t('trends.emptyHeading')}</h2>
          <p>{t('trends.emptyText')}</p>
          <Link to={ROUTES.LOG} className="trends__empty-link">
            {t('trends.logFood')} <AppIcon name="arrow" size={16} />
          </Link>
        </section>
      ) : (
        <>
          <section aria-labelledby="averages-heading">
            <h2 id="averages-heading" className="trends__heading">
              {t('trends.averagesHeading')}
            </h2>
            <div className="dashboard__stats trends__stats">
              {macros.map((item) => (
                <NutritionStat key={item.id} item={item} />
              ))}
            </div>
          </section>
          <section className="trends__panel" aria-labelledby="calories-heading">
            <h2 id="calories-heading" className="trends__heading">
              {t('trends.caloriesHeading')}
            </h2>
            <CaloriesChart
              days={days}
              target={calorieTarget}
              summary={t('trends.chartSummary', {
                days: range,
                count: loggedDays,
                average: formatCalories(averages.calories ?? 0),
              })}
            />
            <details className="trends__table">
              <summary>{t('trends.showTable')}</summary>
              <div className="trends__table-scroll">
                <table>
                  <caption>{t('trends.tableCaption', { days: range })}</caption>
                  <thead>
                    <tr>
                      <th scope="col">{t('trends.day')}</th>
                      <th scope="col">{t('trends.foods')}</th>
                      {MAIN_NUTRIENTS.map((item) => (
                        <th scope="col" key={item.id}>
                          {item.label} ({item.unit})
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {[...days].reverse().map((day) => (
                      <tr key={day.date}>
                        <th scope="row">
                          <Link to={`${ROUTES.DASHBOARD}?date=${day.date}`}>
                            {shortDayName(day.date, today)}
                          </Link>
                        </th>
                        <td>{day.count}</td>
                        {MAIN_NUTRIENTS.map((item) => (
                          <td key={item.id}>
                            {day.knownCounts[item.id] ? formatAmount(day.totals[item.id]) : '—'}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </section>
          <section className="trends__panel" aria-labelledby="micros-heading">
            <h2 id="micros-heading" className="trends__heading">
              {t('trends.microsHeading')}
            </h2>
            <MicronutrientSection sections={micros} defaultOpen={false} />
          </section>
          <p className="trends__note">{t('trends.note')}</p>
        </>
      )}
      {(water.days > 0 || activity.days > 0) && (
        <section className="trends__panel" aria-labelledby="water-activity-heading">
          <h2 id="water-activity-heading" className="trends__heading">
            {t('trends.waterActivityHeading')}
          </h2>
          <dl className="trends__facts">
            <div>
              <dt>{t('water.heading')}</dt>
              <dd>
                {water.days
                  ? t('trends.waterAverage', {
                      cups: water.averageCups,
                      ml: Math.round(water.averageCups * CUP_ML),
                      count: water.days,
                    })
                  : t('trends.noneLogged')}
              </dd>
            </div>
            <div>
              <dt>{t('exercise.heading')}</dt>
              <dd>
                {activity.days
                  ? t('trends.activityTotal', {
                      total: exerciseTotalText(activity),
                      count: activity.days,
                    })
                  : t('trends.noneLogged')}
              </dd>
            </div>
          </dl>
        </section>
      )}
    </main>
  )
}
