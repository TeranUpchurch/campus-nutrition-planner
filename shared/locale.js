/**
 * The one place that decides how dates and numbers are shown (plan task Q16,
 * AGENT_NOTES issue 89). All app text is English for now, so display formatting
 * uses a fixed English locale to match it; when translations arrive, choose the
 * locale here (for example from navigator.languages) and every screen follows.
 *
 * Code that reads date *parts* (campus "today", minutes since midnight) must keep
 * its own fixed locale: it parses the output, it does not display it.
 */
export const DISPLAY_LOCALE = 'en-US'

const numberFormats = new Map()
const dateFormats = new Map()

function cached(cache, Format, options) {
  const key = JSON.stringify(options)
  if (!cache.has(key)) cache.set(key, new Format(DISPLAY_LOCALE, options))
  return cache.get(key)
}

/** A number for display, e.g. 2633 -> "2,633". Non-finite values become "-". */
export function formatNumber(value, options = { maximumFractionDigits: 2 }) {
  return Number.isFinite(value)
    ? cached(numberFormats, Intl.NumberFormat, options).format(value)
    : '-'
}

/** A date or time for display with Intl.DateTimeFormat options (timeZone included). */
export function formatDate(value, options) {
  return cached(dateFormats, Intl.DateTimeFormat, options).format(value)
}
