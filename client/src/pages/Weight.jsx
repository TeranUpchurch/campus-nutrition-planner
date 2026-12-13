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
import './Weight.css'
import { t } from '@/i18n'

/**
 * The optional weight log (plan task M10), reached from the Profile page.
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
      setError(t('weight.dateError'))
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
      setStatus(
        t('weight.saved', {
          weight: displayWeight(parsed.kg, unit),
          unit,
          day: shortDayName(date, today),
        }),
      )
    }
  }
  const remove = (day) => {
    const kg = days[day]
    if (!removeWeight(day)) return
    setStatus('')
    showToast({
      message: t('weight.removed', { day: shortDayName(day, today) }),
      actionLabel: t('weight.undo'),
      onAction: () => saveWeight(day, kg, today),
    })
  }
  const useInProfile = () => {
    saveProfile({ ...profile, weightKg: latest.kg })
    setStatus(t('weight.profileUpdated', { weight: displayWeight(latest.kg, unit), unit }))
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
          {t('weight.logHeading')}
        </h2>
        <form className="weight__form" onSubmit={submit} noValidate>
          <div className="weight__field">
            <label htmlFor="weight-date">{t('weight.date')}</label>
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
              {t('weight.weight')} <span>({unit})</span>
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
          <div className="weight__units" role="group" aria-label={t('weight.unit')}>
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
            {t('weight.save')}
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
                ? t('weight.profileEmpty')
                : t('weight.profileUses', { weight: displayWeight(profileKg, unit), unit })}
            </p>
            <button type="button" onClick={useInProfile}>
              {t('weight.useInProfile', { weight: displayWeight(latest.kg, unit), unit })}
            </button>
          </div>
        )}
      </section>

      <section className="weight__panel" aria-labelledby="weight-trend-heading">
        <div className="weight__toolbar">
          <h2 id="weight-trend-heading" className="weight__heading">
            {t('weight.trendHeading')}
          </h2>
          <div className="weight__range" role="group" aria-label={t('weight.range')}>
            {WEIGHT_RANGES.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={range === option}
                onClick={() => chooseRange(option)}
              >
                {t('weight.lastDays', { count: option })}
              </button>
            ))}
          </div>
        </div>
        {loggedInRange === 0 ? (
          <p className="weight__empty">{t('weight.empty', { days: range })}</p>
        ) : (
          <>
            {currentTrend !== null && (
              <p className="weight__summary">
                {t('weight.currentTrend', { weight: displayWeight(currentTrend, unit), unit })}
              </p>
            )}
            <WeightChart
              points={points}
              unit={unit}
              summary={t('weight.chartSummary', {
                days: range,
                count: loggedInRange,
                weight: displayWeight(currentTrend, unit),
                unit,
              })}
            />
          </>
        )}
        {logged.length > 0 && (
          <details className="weight__table">
            <summary>{t('weight.showTable', { count: logged.length })}</summary>
            <div className="weight__table-scroll">
              <table>
                <caption>{t('weight.tableCaption')}</caption>
                <thead>
                  <tr>
                    <th scope="col">{t('weight.day')}</th>
                    <th scope="col">
                      {t('weight.weight')} ({unit})
                    </th>
                    <th scope="col">
                      {t('weight.legendTrend')} ({unit})
                    </th>
                    <th scope="col">
                      <span className="weight__sr-only">{t('weight.actions')}</span>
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
                          {t('weight.remove')}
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

      <p className="weight__note">{t('weight.note')}</p>
      <p className="weight__note">
        {t('support.line')} <Link to={ROUTES.PROFILE}>{t('weight.backToProfile')}</Link>
      </p>
    </main>
  )
}
