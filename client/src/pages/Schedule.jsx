import { useLayoutEffect, useRef, useState } from 'react'
import {
  EVENT_TYPES,
  WEEKDAYS,
  emptyScheduleEvent,
  eventsForDay,
  findScheduleConflicts,
  formatScheduleTime,
  validateScheduleEvent,
} from '@shared/schedule'
import { useSchedule } from '@/hooks/useSchedule'
import { useToast } from '@/hooks/useToast'
import AppIcon from '@/components/AppIcon'
import { formatNumber } from '@shared/locale'
import './Schedule.css'

function FieldError({ field, errors }) {
  if (!errors[field]) return null
  return (
    <p className="schedule__error" id={`schedule-${field}-error`}>
      {errors[field]}
    </p>
  )
}

function Schedule() {
  const { events, storageWarning, saveEvent, deleteEvent, restoreEvent } = useSchedule()
  const { showToast } = useToast()
  // Undo runs after later renders; it must restore into the current list, not the
  // one from when the event was deleted (same pattern as Log Food's undo).
  const restoreRef = useRef(restoreEvent)
  useLayoutEffect(() => {
    restoreRef.current = restoreEvent
  })
  const [form, setForm] = useState(emptyScheduleEvent)
  const [errors, setErrors] = useState({})
  const [status, setStatus] = useState('')
  const titleInput = useRef(null)
  const editing = Boolean(form.id)
  const conflicts = findScheduleConflicts(form, events)
  const today = new Date().getDay()

  const fieldProps = (field) => ({
    id: `schedule-${field}`,
    'aria-invalid': Boolean(errors[field]),
    'aria-describedby': errors[field] ? `schedule-${field}-error` : undefined,
  })

  const changeField = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
  }

  const resetForm = () => {
    setForm(emptyScheduleEvent())
    setErrors({})
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    const nextErrors = validateScheduleEvent(form)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) {
      setStatus('Check the highlighted fields before saving.')
      const firstField = Object.keys(nextErrors)[0]
      if (firstField === 'days') {
        document.getElementById('schedule-day-1')?.focus()
      } else {
        document.getElementById(`schedule-${firstField}`)?.focus()
      }
      return
    }
    const persisted = saveEvent(form)
    setStatus(
      `${form.title.trim()} ${editing ? 'updated' : 'added'}${persisted ? ' and saved' : ''}.`,
    )
    resetForm()
  }

  const handleEdit = (event) => {
    setForm({ ...event, days: [...event.days] })
    setErrors({})
    setStatus(`Editing ${event.title}.`)
    titleInput.current?.focus()
    titleInput.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  // Deleting removes the event from every day it repeats on, so it can be undone
  // from the toast (AGENT_NOTES issue 99) instead of asking for confirmation first.
  const handleDelete = (event) => {
    const index = events.findIndex((item) => item.id === event.id)
    const persisted = deleteEvent(event.id)
    if (form.id === event.id) resetForm()
    setStatus('')
    showToast({
      message: persisted
        ? `${event.title} removed from all its scheduled days and saved.`
        : `${event.title} removed from all its scheduled days.`,
      actionLabel: 'Undo',
      onAction: () => {
        // The restored event shows either way; say whether it was also saved.
        showToast({
          message: restoreRef.current(event, index)
            ? `${event.title} is back on your schedule.`
            : `${event.title} is back on your schedule for now, but could not be saved in this browser.`,
        })
      },
    })
  }

  return (
    <main className="schedule" aria-labelledby="page-title">
      <h2 className="schedule__title">Schedule</h2>
      <p className="schedule__lede">
        Add your classes, work shifts, and workouts to keep your weekly routine in one place.
      </p>
      <p className="schedule__status" role="status" aria-live="polite">
        {status}
      </p>
      {storageWarning && (
        <p className="schedule__storage-warning" role="alert">
          {storageWarning}
        </p>
      )}

      <div className="schedule__layout">
        <section className="schedule__week" aria-labelledby="week-heading">
          <div className="schedule__week-header">
            <h3 id="week-heading">Your week</h3>
            <span className="schedule__count">
              {events.length === 1
                ? `${formatNumber(events.length)} event`
                : `${formatNumber(events.length)} events`}
            </span>
            {/* Phones and tablets: the form is below the week, so a shortcut to it. */}
            <button
              type="button"
              className="schedule__jump"
              onClick={() => {
                titleInput.current?.focus({ preventScroll: true })
                titleInput.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
              }}
            >
              <AppIcon name="plus" size={16} />
              New event
            </button>
          </div>
          {events.length === 0 && (
            <div className="schedule__empty">
              <span className="schedule__empty-icon" aria-hidden="true">
                <AppIcon name="schedule" size={22} />
              </span>
              <p>
                Your schedule is empty. Add your first event to start building your week.
                <span>Meal plans then fit around your classes, shifts and workouts.</span>
              </p>
            </div>
          )}
          {/* An empty week is the message above, not seven empty cards (U13). */}
          {events.length > 0 && (
            <>
              <p className="schedule__hint schedule__week-hint">
                Editing or deleting an event updates every day it repeats on.
              </p>
              <div className="schedule__agenda">
                {WEEKDAYS.map((day) => {
                  const dayEvents = eventsForDay(events, day.value)
                  return (
                    <section
                      key={day.value}
                      className={`schedule__day${day.value === today ? ' schedule__day--today' : ''}${
                        dayEvents.length === 0 ? ' schedule__day--free' : ''
                      }`}
                      aria-labelledby={`schedule-heading-${day.value}`}
                    >
                      <div className="schedule__day-heading">
                        <h4 id={`schedule-heading-${day.value}`}>{day.label}</h4>
                        {day.value === today && <span className="schedule__today">Today</span>}
                      </div>
                      {dayEvents.length === 0 ? (
                        <p className="schedule__free">No events scheduled</p>
                      ) : (
                        <ul className="schedule__events">
                          {dayEvents.map((event) => {
                            const overlaps = findScheduleConflicts(event, events).some((conflict) =>
                              conflict.days.includes(day.value),
                            )
                            return (
                              <li
                                key={event.id}
                                className={`schedule__event schedule__event--${event.type}`}
                              >
                                <p className="schedule__event-time">
                                  <time dateTime={event.startTime}>
                                    {formatScheduleTime(event.startTime)}
                                  </time>
                                  <span aria-hidden="true"> – </span>
                                  <span className="sr-only"> to </span>
                                  <time dateTime={event.endTime}>
                                    {formatScheduleTime(event.endTime)}
                                  </time>
                                </p>
                                <div className="schedule__event-info">
                                  <h5 className="schedule__event-title">{event.title}</h5>
                                  <p className="schedule__event-meta">
                                    <span className="schedule__event-type">
                                      {EVENT_TYPES.find((type) => type.value === event.type)?.label}
                                    </span>
                                    {event.location && <span>{event.location}</span>}
                                  </p>
                                  {overlaps && (
                                    <p className="schedule__overlap">Overlaps another event</p>
                                  )}
                                </div>
                                <div className="schedule__event-actions">
                                  <button
                                    type="button"
                                    className="schedule__secondary"
                                    aria-label={`Edit ${event.title} on ${day.label}`}
                                    onClick={() => handleEdit(event)}
                                  >
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    className="schedule__delete"
                                    aria-label={`Delete ${event.title} from all days`}
                                    onClick={() => handleDelete(event)}
                                  >
                                    Delete
                                  </button>
                                </div>
                              </li>
                            )
                          })}
                        </ul>
                      )}
                    </section>
                  )
                })}
              </div>
            </>
          )}
        </section>
        <section
          className="schedule__editor"
          aria-labelledby="event-form-heading"
          id="schedule-editor"
        >
          <h3 id="event-form-heading">{editing ? 'Edit event' : 'Add an event'}</h3>
          <p className="schedule__hint">Events repeat every week. Times use your local time.</p>
          <form className="schedule__form" onSubmit={handleSubmit} noValidate>
            <div className="schedule__field">
              <label htmlFor="schedule-title">Event name</label>
              <input
                {...fieldProps('title')}
                ref={titleInput}
                type="text"
                value={form.title}
                onChange={changeField('title')}
                maxLength={100}
                placeholder="e.g. Biology lecture"
                required
              />
              <FieldError field="title" errors={errors} />
            </div>
            <div className="schedule__field">
              <label htmlFor="schedule-type">Event type</label>
              <select {...fieldProps('type')} value={form.type} onChange={changeField('type')}>
                {EVENT_TYPES.map((type) => (
                  <option key={type.value} value={type.value}>
                    {type.label}
                  </option>
                ))}
              </select>
              <FieldError field="type" errors={errors} />
            </div>
            <fieldset
              className="schedule__days-field"
              aria-describedby={errors.days ? 'schedule-days-error' : undefined}
            >
              <legend>Repeats on</legend>
              <div className="schedule__day-options">
                {WEEKDAYS.map((day) => (
                  <label key={day.value} className="schedule__day-option">
                    <input
                      id={`schedule-day-${day.value}`}
                      type="checkbox"
                      checked={form.days.includes(day.value)}
                      aria-label={day.label}
                      aria-invalid={Boolean(errors.days)}
                      onChange={() => {
                        setForm((current) => ({
                          ...current,
                          days: current.days.includes(day.value)
                            ? current.days.filter((value) => value !== day.value)
                            : [...current.days, day.value],
                        }))
                        setErrors((current) => ({ ...current, days: undefined }))
                      }}
                    />
                    {day.shortLabel}
                  </label>
                ))}
              </div>
              <FieldError field="days" errors={errors} />
            </fieldset>
            <div className="schedule__times">
              <div className="schedule__field">
                <label htmlFor="schedule-startTime">Start time</label>
                <input
                  {...fieldProps('startTime')}
                  type="time"
                  value={form.startTime}
                  onChange={changeField('startTime')}
                  required
                />
                <FieldError field="startTime" errors={errors} />
              </div>
              <div className="schedule__field">
                <label htmlFor="schedule-endTime">End time</label>
                <input
                  {...fieldProps('endTime')}
                  type="time"
                  value={form.endTime}
                  onChange={changeField('endTime')}
                  required
                />
                <FieldError field="endTime" errors={errors} />
              </div>
            </div>
            <div className="schedule__field">
              <label htmlFor="schedule-location">Location (optional)</label>
              <input
                {...fieldProps('location')}
                type="text"
                value={form.location}
                onChange={changeField('location')}
                maxLength={120}
                placeholder="e.g. Science Hall, room 204"
              />
              <FieldError field="location" errors={errors} />
            </div>
            {conflicts.length > 0 && (
              <div className="schedule__conflict" role="status">
                <p>This event overlaps with:</p>
                <ul>
                  {conflicts.map((conflict) => (
                    <li key={conflict.id}>
                      {conflict.title} on{' '}
                      {WEEKDAYS.filter((day) => conflict.days.includes(day.value))
                        .map((day) => day.shortLabel)
                        .join(', ')}
                    </li>
                  ))}
                </ul>
                <p>You can still save it.</p>
              </div>
            )}
            <div className="schedule__actions">
              <button type="submit" className="schedule__primary">
                {editing ? 'Save changes' : 'Add event'}
              </button>
              {editing && (
                <button
                  type="button"
                  className="schedule__secondary"
                  onClick={() => {
                    resetForm()
                    setStatus('Editing cancelled.')
                  }}
                >
                  Cancel
                </button>
              )}
            </div>
            <p className="schedule__hint">
              Saved automatically in this browser when you add or edit.
            </p>
          </form>
        </section>
      </div>
    </main>
  )
}

export default Schedule
