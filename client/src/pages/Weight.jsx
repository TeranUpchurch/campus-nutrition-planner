import { useId, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import WeightChart from '@/components/WeightChart'
import { fullDayName, shortDayName } from '@/data/logDay'
import { trendDates } from '@/data/trends'
import {
  WEIGHT_RANGES,
  WEIGHT_UNIT_OPTIONS,
  displayWeight,
  latestWeight,
  parseWeight,
  weightTrend,
} from '@shared/weight'
import { useCampusToday } from '@/hooks/useCampusToday'
import { useProfile } from '@/hooks/useProfile'
import { useToast } from '@/hooks/useToast'
import { useWeight } from '@/hooks/useWeight'
import { ROUTES } from '@/utils/navigation'
import { formatNumber } from '@shared/locale'
import './Weight.css'

/**
 * The optional weight log, reached from the Profile page.
 * Neutral on purpose (AGENT_NOTES human factors and the owner's choices on
 * 2026-12-08): no goal weight, no praise or colour for up or down, and the
 * calorie targets change only if the student chooses to copy a weight into
 * their profile.
 */
export default function Weight() {
  const today = useCampusToday()
  const { days, unit, storageWarning, saveWeight, removeWeight, setUnit } = useWeight()
  const { profile, saveProfile } = useProfile()
  const { showToast } = useToast()
  const [params, setParams] = useSearchParams()
  const range = WEIGHT_RANGES.includes(Number(params.get('days')))
    ? Number(params.get('days'))
    : WEIGHT_RANGES[0]
  const [date, setDate] = useState(today)
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const formId = useId()

  const latest = latestWeight(days)
  const dates = trendDates(today, range)
  const points = weightTrend(days, dates).map((point) => ({ ...point, kg: days[point.date] }))
  const loggedInRange = points.filter((point) => point.kg !== undefined).length
  const currentTrend = points.at(-1)?.trend ?? null
  const logged = Object.keys(days).sort().reverse()
  const profileKg = Number(profile.weightKg) || null
  const offerProfile = latest && (profileKg === null || Math.abs(profileKg - latest.kg) >= 0.05)

  const submit = (event) => {
    event.preventDefault()
    if (!date || date > today) {
      setError('Choose today or an earlier day.')
      return
    }
    const parsed = parseWeight(text, unit)
    if (parsed.error) {
      setError(parsed.error)
      document.getElementById('weight-value')?.focus()
      return
    }
    setError('')
    if (saveWeight(date, parsed.kg, today)) {
      setText('')
      setStatus(`Saved ${displayWeight(parsed.kg, unit)} ${unit} for ${shortDayName(date, today)}.`)
    }
  }
  const remove = (day) => {
    const kg = days[day]
    if (!removeWeight(day)) return
    setStatus('')
    showToast({
      message: `Removed the weight for ${shortDayName(day, today)}.`,
      actionLabel: 'Undo',
      onAction: () => saveWeight(day, kg, today),
    })
  }
  const useInProfile = () => {
    const problem = saveProfile({ ...profile, weightKg: latest.kg })
    if (problem) {
      setStatus(problem)
      return
    }
    setStatus(
      `Profile updated. Your daily targets now use ${displayWeight(latest.kg, unit)} ${unit}.`,
    )
  }
  const chooseRange = (next) =>
    setParams(
      (current) => {
        const updated = new URLSearchParams(current)
        if (next === WEIGHT_RANGES[0]) updated.delete('days')
        else updated.set('days', String(next))
        return updated
      },
      { replace: true },
    )

  return (
    <main className="weight" aria-labelledby="page-title">
      <section className="weight__panel" aria-labelledby={`${formId}-heading`}>
        <h2 id={`${formId}-heading`} className="weight__heading">
          {'Log a weight'}
        </h2>
        <form className="weight__form" onSubmit={submit} noValidate>
          <div className="weight__field">
            <label htmlFor="weight-date">{'Day'}</label>
            <input
              id="weight-date"
              type="date"
              value={date}
              max={today}
              onChange={(event) => setDate(event.target.value)}
            />
          </div>
          <div className="weight__field">
            <label htmlFor="weight-value">
              {'Weight'} <span>({unit})</span>
            </label>
            <input
              id="weight-value"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              value={text}
              onChange={(event) => setText(event.target.value)}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? 'weight-error' : undefined}
            />
          </div>
          <div className="weight__units" role="group" aria-label={'Weight unit'}>
            {WEIGHT_UNIT_OPTIONS.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={unit === option}
                onClick={() => setUnit(option)}
              >
                {option}
              </button>
            ))}
          </div>
          <button type="submit" className="weight__save">
            {'Save weight'}
          </button>
        </form>
        {(error || storageWarning) && (
          <p id="weight-error" className="weight__error">
            {error || storageWarning}
          </p>
        )}
        <p className="weight__status" role="status">
          {status}
        </p>
        {offerProfile && (
          <div className="weight__profile">
            <p>
              {profileKg === null
                ? 'Your profile has no weight yet, so general targets apply.'
                : `Your profile uses ${displayWeight(profileKg, unit)} ${unit} for your daily targets.`}
            </p>
            <button type="button" onClick={useInProfile}>
              {`Use ${displayWeight(latest.kg, unit)} ${unit} in my profile`}
            </button>
          </div>
        )}
      </section>

      <section className="weight__panel" aria-labelledby="weight-trend-heading">
        <div className="weight__toolbar">
          <h2 id="weight-trend-heading" className="weight__heading">
            {'Your weight over time'}
          </h2>
          <div className="weight__range" role="group" aria-label={'Days shown'}>
            {WEIGHT_RANGES.map((option) => (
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
        </div>
        {loggedInRange === 0 ? (
          <p className="weight__empty">{`No weights logged in the last ${formatNumber(range)} days.`}</p>
        ) : (
          <>
            {currentTrend !== null && (
              <p className="weight__summary">
                {`Trend: ${displayWeight(currentTrend, unit)} ${unit}`}
              </p>
            )}
            <WeightChart
              points={points}
              unit={unit}
              summary={
                loggedInRange === 1
                  ? `Weight over the last ${formatNumber(range)} days: ${formatNumber(loggedInRange)} weight logged; the trend is ${displayWeight(currentTrend, unit)} ${unit}.`
                  : `Weight over the last ${formatNumber(range)} days: ${formatNumber(loggedInRange)} weights logged; the trend is ${displayWeight(currentTrend, unit)} ${unit}.`
              }
            />
          </>
        )}
        {logged.length > 0 && (
          <details className="weight__table">
            <summary>
              {logged.length === 1
                ? `Show ${formatNumber(logged.length)} logged weight`
                : `Show all ${formatNumber(logged.length)} logged weights`}
            </summary>
            <div className="weight__table-scroll">
              <table>
                <caption>{'Logged weights, newest first'}</caption>
                <thead>
                  <tr>
                    <th scope="col">{'Day'}</th>
                    <th scope="col">
                      {'Weight'} ({unit})
                    </th>
                    <th scope="col">
                      {'Trend'} ({unit})
                    </th>
                    <th scope="col">
                      <span className="weight__sr-only">{'Actions'}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {logged.map((day) => (
                    <tr key={day}>
                      <th scope="row">{shortDayName(day, today)}</th>
                      <td>{displayWeight(days[day], unit)}</td>
                      <td>{displayWeight(weightTrend(days, [day])[0].trend, unit)}</td>
                      <td>
                        <button type="button" onClick={() => remove(day)}>
                          {'Remove'}
                          <span className="weight__sr-only"> ({fullDayName(day)})</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        )}
      </section>

      <p className="weight__note">
        {
          'Weight changes from day to day with water and food, so the trend line smooths it out. Your weights only change your targets if you choose to update your profile.'
        }
      </p>
      <p className="weight__note">
        {'If food, weight or exercise worries you, campus health services can help.'}{' '}
        <Link to={ROUTES.PROFILE}>{'Back to your profile'}</Link>
      </p>
    </main>
  )
}
