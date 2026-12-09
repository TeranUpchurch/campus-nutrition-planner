// Relative imports: pure modules that use t() run under plain `node --test`.
import { DISPLAY_LOCALE, formatNumber } from '../../../shared/locale.js'
import en from './en.js'

/**
 * App text by key (plan task Q16). English only for now; a translation would be
 * another catalog like en.js, chosen together with DISPLAY_LOCALE.
 *
 *   t('logFood.removed', { name: 'Oatmeal' })   -> "Oatmeal removed."
 *   t('count.events', { count: 1200 })          -> "1,200 events"
 *
 * Plural text picks its form with Intl.PluralRules for the display locale, so a
 * language with other plural forms (few, many) needs no code changes.
 */
export const MESSAGES = en

const pluralRules = new Intl.PluralRules(DISPLAY_LOCALE)

export function t(key, params = {}) {
  const message = MESSAGES[key]
  if (message === undefined) {
    // i18n.test.js checks every key in the code exists; never break a page over text.
    console.error(`Missing text: ${key}`)
    return key
  }
  const text =
    typeof message === 'string'
      ? message
      : (message[pluralRules.select(Number(params.count))] ?? message.other)
  return text.replace(/\{(\w+)\}/g, (placeholder, name) => {
    const value = params[name]
    if (value === undefined) return placeholder
    return typeof value === 'number' ? formatNumber(value) : String(value)
  })
}
