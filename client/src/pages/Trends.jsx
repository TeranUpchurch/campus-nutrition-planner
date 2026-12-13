import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import AppIcon from '@/components/AppIcon'
import CaloriesChart from '@/components/CaloriesChart'
import MicronutrientSection from '@/components/MicronutrientSection'
import NutritionSummary from '@/components/NutritionSummary'
import { MAIN_NUTRIENTS, formatCalories, formatTotal } from '@shared/foodLog'
import { shortDayName } from '@/data/logDay'
import { buildMacroSections, buildNutrientSections } from '@shared/nutrients'
import { personalizedGoals } from '@shared/requirements'
import {
  TREND_RANGES,
  activitySummary,
  averageDays,
  dailySummaries,
  trendDates,
  trendRange,
  waterSummary,
} from '@/data/trends'
import { CUP_ML } from '@shared/water'
import { exerciseTotalText } from '@/components/logFood/exerciseText'
import { useExercise } from '@/hooks/useExercise'
import { useWater } from '@/hooks/useWater'
import { useCampusToday } from '@/hooks/useCampusToday'
import { useFoodLog } from '@/hooks/useFoodLog'
import { useProfile } from '@/hooks/useProfile'
import { ROUTES } from '@/utils/navigation'
import { formatNumber } from '@shared/locale'
import './Trends.css'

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
        <div className="trends__range" role="group" aria-label={'Time range'}>
          {TREND_RANGES.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={range === option}
              onClick={() => chooseRange(option)}
            >
              {option === 1
                ? `Last ${formatNumber(option)} day`
                : `Last ${formatNumber(option)} days`}
            </button>
          ))}
        </div>
        <p className="trends__logged" aria-live="polite">
          {`Food logged on ${formatNumber(loggedDays)} of the last ${formatNumber(range)} days`}
        </p>
      </div>
      {loggedDays === 0 ? (
        <section className="trends__empty">
          <span>
            <AppIcon name="log" size={27} />
          </span>
          <h2>{'Nothing logged in this time yet'}</h2>
          <p>{'Averages and a chart appear here once you log food on at least one day.'}</p>
          <Link to={ROUTES.LOG} className="trends__empty-link">
            {'Log food'} <AppIcon name="arrow" size={16} />
          </Link>
        </section>
      ) : (
        <>
          <section aria-labelledby="averages-heading">
            <h2 id="averages-heading" className="trends__heading">
              {'Daily averages'}
            </h2>
            <NutritionSummary items={macros} as="div" />
          </section>
          <section className="trends__panel" aria-labelledby="calories-heading">
            <h2 id="calories-heading" className="trends__heading">
              {'Calories per day'}
            </h2>
            <CaloriesChart
              days={days}
              target={calorieTarget}
              summary={
                loggedDays === 1
                  ? `Bar chart of calories per day over the last ${formatNumber(range)} days. ${formatNumber(loggedDays)} day with food logged; average ${formatCalories(averages.calories ?? 0)} kcal. The table below lists each day.`
                  : `Bar chart of calories per day over the last ${formatNumber(range)} days. ${formatNumber(loggedDays)} days with food logged; average ${formatCalories(averages.calories ?? 0)} kcal. The table below lists each day.`
              }
            />
            <details className="trends__table">
              <summary>{'Show each day as a table'}</summary>
              <div className="trends__table-scroll">
                <table>
                  <caption>{`Totals for each of the last ${formatNumber(range)} days, newest first`}</caption>
                  <thead>
                    <tr>
                      <th scope="col">{'Day'}</th>
                      <th scope="col">{'Foods'}</th>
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
                            {day.knownCounts[item.id]
                              ? formatTotal(day.totals[item.id], item.unit)
                              : '—'}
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
              {'Average vitamins and minerals'}
            </h2>
            <MicronutrientSection sections={micros} defaultOpen={false} />
          </section>
          <p className="trends__note">
            {
              'Averages count only days with food logged, and each nutrient only on days when a food listed it. Amounts not listed on a food are left out.'
            }
          </p>
        </>
      )}
      {(water.days > 0 || activity.days > 0) && (
        <section className="trends__panel" aria-labelledby="water-activity-heading">
          <h2 id="water-activity-heading" className="trends__heading">
            {'Water and activity'}
          </h2>
          <dl className="trends__facts">
            <div>
              <dt>{'Water'}</dt>
              <dd>
                {water.days
                  ? water.days === 1
                    ? `${formatNumber(water.averageCups)} cups (${formatNumber(Math.round(water.averageCups * CUP_ML))} ml) on the ${formatNumber(water.days)} day with water logged`
                    : `An average of ${formatNumber(water.averageCups)} cups (${formatNumber(Math.round(water.averageCups * CUP_ML))} ml) on the ${formatNumber(water.days)} days with water logged`
                  : 'Nothing logged in these days'}
              </dd>
            </div>
            <div>
              <dt>{'Activity'}</dt>
              <dd>
                {activity.days
                  ? activity.days === 1
                    ? `${exerciseTotalText(activity)} on ${formatNumber(activity.days)} day`
                    : `${exerciseTotalText(activity)} over ${formatNumber(activity.days)} days`
                  : 'Nothing logged in these days'}
              </dd>
            </div>
          </dl>
        </section>
      )}
    </main>
  )
}
