export function formatMealMinute(minute) {
  const hours = Math.floor(minute / 60) % 24
  return (
    (hours % 12 || 12) + ':' + String(minute % 60).padStart(2, '0') + (hours < 12 ? ' AM' : ' PM')
  )
}
export function mealTimeLabel(meal) {
  if (meal.timeSegments?.length)
    return meal.timeSegments
      .map(({ start, end }) => formatMealMinute(start) + ' – ' + formatMealMinute(end))
      .join(', ')
  if (meal.timingConflict) return 'Service: ' + meal.hours
  const minute = (value) => {
    const [hour, minute] = value.split(':').map(Number)
    return hour * 60 + minute
  }
  return formatMealMinute(minute(meal.time)) + ' – ' + formatMealMinute(minute(meal.endTime))
}
