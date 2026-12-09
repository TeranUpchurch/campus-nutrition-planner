import { clockMinutes, mealTimeWindows, serviceWindow } from './planningEligibility.js'
import { validLogDate } from './foodLog.js'

export function weekDates(date) {
  if (!validLogDate(date)) throw new Error('Choose a valid week date.')
  const start = new Date(date + 'T12:00:00Z')
  start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7))
  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(start)
    day.setUTCDate(day.getUTCDate() + index)
    return day.toISOString().slice(0, 10)
  })
}

/** Today and the six days after it: the rolling week the Meal Plan shows (AGENT_NOTES 52). */
export function upcomingDates(today, count = 7) {
  if (!validLogDate(today)) throw new Error('Choose a valid week date.')
  return Array.from({ length: count }, (_, index) => {
    const day = new Date(today + 'T12:00:00Z')
    day.setUTCDate(day.getUTCDate() + index)
    return day.toISOString().slice(0, 10)
  })
}

/**
 * Dates whose saved plans are loaded: from Monday of this week (so earlier days
 * this week can still be shown) through the rolling week.
 */
export function planWindowDates(today) {
  return [...new Set([...weekDates(today), ...upcomingDates(today)])].sort()
}

export function datedPlanKey(baseKey, date) {
  return baseKey + '.date.' + date
}

/** Calendar blocks use current recurring events and preserve only free meal portions. */
export function dayTimeline(plan, events, date, { minute = 0, settings = plan?.settings } = {}) {
  const weekday = new Date(date + 'T12:00:00Z').getUTCDay()
  const blocks = events
    .filter((event) => event.days.includes(weekday))
    .map((event) => ({
      id: 'event:' + event.id,
      kind: 'event',
      title: event.title,
      subtitle: event.location || event.type,
      start: clockMinutes(event.startTime),
      end: clockMinutes(event.endTime),
      status: 'event',
    }))
  const reserved = []
  for (const meal of plan?.meals || []) {
    const window = serviceWindow(meal.hours)
    if (!window) continue
    const timing = mealTimeWindows(window, events, date, settings, minute, reserved)
    timing.segments.forEach((segment, index) =>
      blocks.push({
        ...segment,
        id: 'meal:' + meal.id + ':' + index,
        kind: 'meal',
        title: meal.name,
        subtitle: meal.foods.map(({ food }) => food.name).join(', '),
        status: timing.status,
        part: index + 1,
        parts: timing.segments.length,
      }),
    )
    if (timing.status !== 'conflict') reserved.push(...timing.segments)
  }
  return layoutTimeline(blocks)
}

/** Assign overlapping events distinct columns without hiding either one. */
export function layoutTimeline(blocks) {
  const sorted = blocks
    .map((block) => ({ ...block }))
    .sort((a, b) => a.start - b.start || a.end - b.end)
  const groups = []
  let group = []
  let end = -1
  for (const block of sorted) {
    if (block.start >= end && group.length) {
      groups.push(group)
      group = []
    }
    group.push(block)
    end = group.length === 1 ? block.end : Math.max(end, block.end)
  }
  if (group.length) groups.push(group)
  return groups.flatMap((items) => {
    const lanes = []
    for (const item of items) {
      let lane = lanes.findIndex((end) => end <= item.start)
      if (lane < 0) lane = lanes.length
      lanes[lane] = item.end
      item.lane = lane
    }
    return items.map((item) => ({ ...item, laneCount: lanes.length }))
  })
}
