// When a dining hall says it is closed for a break. Bon Appétit lists it among the
// weekly hours as { name: 'Café Closed', hours: 'Dec 21 - Jan 3' }.
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const DAY = String.raw`([a-z]{3})[a-z]*\.?\s+(\d{1,2})`
const PERIOD = new RegExp(String.raw`^${DAY}(?:\s*[-–—]\s*${DAY})?$`, 'i')

/** Month and day as one number that sorts by calendar: Dec 21 is 1221. */
const monthDay = (month, day) => {
  const index = MONTHS.indexOf(month.toLowerCase())
  return index < 0 ? null : (index + 1) * 100 + Number(day)
}

/**
 * The break `menu.date` falls in, in the school's own words ("Dec 21 – Jan 3"), or
 * null. The hours name no year, so a period that runs past New Year wraps around. A
 * break that has not started or is over says nothing about this date.
 */
export function closedPeriod(menu) {
  const [, month, day] = String(menu?.date ?? '').split('-')
  const date = Number(month) * 100 + Number(day)
  if (!date) return null
  for (const row of menu.hours?.weekly ?? []) {
    const match = /\bclosed\b/i.test(row?.name ?? '') && PERIOD.exec(String(row.hours).trim())
    if (!match) continue
    const from = monthDay(match[1], match[2])
    const to = match[3] ? monthDay(match[3], match[4]) : from
    if (!from || !to) continue
    if (from <= to ? date >= from && date <= to : date >= from || date <= to)
      return String(row.hours)
        .trim()
        .replace(/\s*[-–—]\s*/, ' – ')
  }
  return null
}
