/** Weekly events use local wall-clock times and JavaScript's weekday numbers. */
export const SCHEDULE_STORAGE_KEY = 'cnp.schedule.v1'

export const WEEKDAYS = [
  { value: 1, label: 'Monday', shortLabel: 'Mon' },
  { value: 2, label: 'Tuesday', shortLabel: 'Tue' },
  { value: 3, label: 'Wednesday', shortLabel: 'Wed' },
  { value: 4, label: 'Thursday', shortLabel: 'Thu' },
  { value: 5, label: 'Friday', shortLabel: 'Fri' },
  { value: 6, label: 'Saturday', shortLabel: 'Sat' },
  { value: 0, label: 'Sunday', shortLabel: 'Sun' },
]

export const EVENT_TYPES = [
  { value: 'class', label: 'Class' },
  { value: 'work', label: 'Work' },
  { value: 'workout', label: 'Workout' },
  { value: 'other', label: 'Other' },
]

export function emptyScheduleEvent() {
  return { title: '', type: 'class', days: [], startTime: '', endTime: '', location: '' }
}

export function normalizeScheduleEvent(raw = {}) {
  const input = raw && typeof raw === 'object' ? raw : {}
  return {
    id: typeof input.id === 'string' ? input.id : '',
    title: typeof input.title === 'string' ? input.title.trim() : '',
    type: typeof input.type === 'string' ? input.type : 'class',
    days: WEEKDAYS.filter((day) => Array.isArray(input.days) && input.days.includes(day.value)).map(
      (day) => day.value,
    ),
    startTime: typeof input.startTime === 'string' ? input.startTime : '',
    endTime: typeof input.endTime === 'string' ? input.endTime : '',
    location: typeof input.location === 'string' ? input.location.trim() : '',
  }
}

export function validateScheduleEvent(raw) {
  const event = normalizeScheduleEvent(raw)
  const errors = {}
  if (!event.title) errors.title = 'Enter an event name.'
  else if (event.title.length > 100) errors.title = 'Use 100 characters or fewer.'
  if (!EVENT_TYPES.some((type) => type.value === event.type)) {
    errors.type = 'Choose an event type.'
  }
  if (event.days.length === 0) errors.days = 'Choose at least one day.'
  const validTime = /^([01]\d|2[0-3]):[0-5]\d$/
  if (!validTime.test(event.startTime)) errors.startTime = 'Enter a valid start time.'
  if (!validTime.test(event.endTime)) errors.endTime = 'Enter a valid end time.'
  if (!errors.startTime && !errors.endTime && event.endTime <= event.startTime) {
    errors.endTime = 'End time must be after start time on the same day.'
  }
  if (event.location.length > 120) errors.location = 'Use 120 characters or fewer.'
  return errors
}

/** Touching time boundaries are allowed, and editing ignores the event itself. */
export function findScheduleConflicts(raw, events) {
  const event = normalizeScheduleEvent(raw)
  if (Object.keys(validateScheduleEvent(event)).length > 0) return []
  return events.flatMap((other) => {
    if (
      other.id === event.id ||
      event.startTime >= other.endTime ||
      event.endTime <= other.startTime
    ) {
      return []
    }
    const days = event.days.filter((day) => other.days.includes(day))
    return days.length > 0 ? [{ id: other.id, title: other.title, days }] : []
  })
}

/**
 * The events with a deleted one put back where it was, for Undo. If the list has
 * changed since (other events added or removed), it goes at that position or the
 * end; if it is already back (Undo pressed twice), nothing changes.
 */
export function restoreScheduleEvent(events, event, index) {
  if (events.some((item) => item.id === event.id)) return events
  const at = Math.min(Math.max(index, 0), events.length)
  return [...events.slice(0, at), event, ...events.slice(at)]
}

export function eventsForDay(events, day) {
  return events
    .filter((event) => event.days.includes(day))
    .sort((a, b) => a.startTime.localeCompare(b.startTime) || a.title.localeCompare(b.title))
}

export function formatScheduleTime(time) {
  const [hours, minutes] = time.split(':').map(Number)
  return `${hours % 12 || 12}:${String(minutes).padStart(2, '0')} ${hours < 12 ? 'AM' : 'PM'}`
}
