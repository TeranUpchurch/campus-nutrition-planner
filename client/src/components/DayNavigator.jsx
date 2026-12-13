import { useLayoutEffect, useRef } from 'react'
import AppIcon from '@/components/AppIcon'
import { FieldError } from '@/components/logFood/fields'
import {
  FIRST_LOG_DAY,
  dayName,
  fullDayName,
  isLoggableDay,
  neighbourDay,
  weekOf,
  weekdayInitial,
} from '@/data/logDay'
import { formatNumber } from '@shared/locale'
import './DayNavigator.css'

/**
 * The day being shown as `‹ Today ›`, with the week around it. Tapping the name
 * opens the browser's own date picker (a date field laid over it, which shows
 * itself when focused from the keyboard). Nothing goes past today; a food log
 * cannot be in the future.
 *
 * `foodCounts` (date -> number of foods) shows the week strip with a dot on each
 * day that has food; leave it out for no strip.
 */
export default function DayNavigator({
  id = 'log-date',
  label = 'Log date',
  date,
  today,
  error,
  onChange,
  foodCounts,
}) {
  const previous = neighbourDay(date, today, -1)
  const next = neighbourDay(date, today, 1)
  const valid = isLoggableDay(date, today)
  const nameId = `${id}-name`
  const recent = date === today || date === neighbourDay(today, today, -1)
  return (
    <div className="day-nav">
      <label htmlFor={id} className="day-nav__sr-only">
        {label}
      </label>
      <div className="day-nav__row">
        <button
          type="button"
          className="day-nav__step"
          onClick={() => previous && onChange(previous)}
          disabled={!previous}
          aria-label={
            previous ? `Previous day, ${fullDayName(previous)}` : 'Previous day (none earlier)'
          }
        >
          <AppIcon name="chevronLeft" size={20} />
        </button>
        <div className="day-nav__picker">
          <span className="day-nav__shown" aria-hidden="true">
            {valid ? dayName(date, today) : 'Choose a day'}
          </span>
          <input
            id={id}
            type="date"
            value={date}
            min={FIRST_LOG_DAY}
            max={today}
            onChange={(event) => onChange(event.target.value)}
            onInput={(event) => onChange(event.target.value)}
            aria-invalid={Boolean(error)}
            aria-describedby={[nameId, error && `${id}-error`].filter(Boolean).join(' ')}
            onClick={(event) => {
              try {
                event.currentTarget.showPicker?.()
              } catch {
                // Some browsers refuse; the field itself still works.
              }
            }}
          />
        </div>
        <button
          type="button"
          className="day-nav__step"
          onClick={() => next && onChange(next)}
          disabled={!next}
          aria-label={
            next
              ? `Next day, ${fullDayName(next)}`
              : 'Next day (today is the latest day you can log)'
          }
        >
          <AppIcon name="chevronRight" size={20} />
        </button>
      </div>
      <div className="day-nav__summary">
        {/* Announced when the day changes, so arrow presses are not silent. */}
        <p id={nameId} className="day-nav__name" aria-live="polite">
          {valid ? (
            <>
              {/* "Today" is in the field above; say it for screen readers only. */}
              <span className="day-nav__sr-only">
                {recent ? `${dayName(date, today)} · ` : dayName(date, today)}
              </span>
              {recent && fullDayName(date)}
            </>
          ) : (
            'Choose a day from 2000 through today.'
          )}
        </p>
        {date !== today && (
          <button type="button" className="day-nav__today" onClick={() => onChange(today)}>
            {'Back to today'}
          </button>
        )}
      </div>
      {foodCounts && valid && (
        <WeekStrip date={date} today={today} foodCounts={foodCounts} onChange={onChange} />
      )}
      <FieldError error={error} id={`${id}-error`} />
    </div>
  )
}

/** The chosen day's Monday-Sunday week; a dot marks days with food. */
function WeekStrip({ date, today, foodCounts, onChange }) {
  const listRef = useRef(null)
  // On the narrowest phones the week scrolls sideways: keep the chosen day in view
  // (scrolling only the strip, never the page).
  useLayoutEffect(() => {
    const list = listRef.current
    const current = list?.querySelector('[aria-current="date"]')
    if (!current || list.scrollWidth <= list.clientWidth) return
    const item = current.parentElement
    list.scrollLeft = item.offsetLeft - (list.clientWidth - item.offsetWidth) / 2
  }, [date])
  return (
    <ul ref={listRef} className="week-strip" aria-label={'This week'}>
      {weekOf(date).map((day) => {
        const count = foodCounts[day] ?? 0
        const loggable = isLoggableDay(day, today)
        return (
          <li key={day}>
            <button
              type="button"
              onClick={() => onChange(day)}
              disabled={!loggable}
              aria-current={day === date ? 'date' : undefined}
            >
              {/* Read aloud in full; the letters and number below are for the eye. */}
              <span className="day-nav__sr-only">
                {`${fullDayName(day)}, ${
                  loggable
                    ? count === 1
                      ? `${formatNumber(count)} food logged`
                      : `${formatNumber(count)} foods logged`
                    : 'not yet'
                }`}
              </span>
              <span className="week-strip__weekday" aria-hidden="true">
                {weekdayInitial(day)}
              </span>
              <span className="week-strip__day" aria-hidden="true">
                {Number(day.slice(8))}
              </span>
              <span
                className={`week-strip__dot${count ? ' week-strip__dot--logged' : ''}`}
                aria-hidden="true"
              />
            </button>
          </li>
        )
      })}
    </ul>
  )
}
