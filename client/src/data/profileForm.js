import { feetInchesToCm, kgToLb, lbToKg } from '../../../shared/profile.js'

/**
 * Pure helpers for the Profile form (AGENT_NOTES issue 29). The form keeps
 * weight in kg and height in cm as strings, whatever units the inputs show.
 */

const oneDecimal = (value) => String(Math.round(value * 10) / 10)

/**
 * The stored kg string for what was typed in the weight field: '' when it is
 * cleared, null when it is not a number (keep the last value).
 */
export function weightInputToKg(value, unit) {
  if (value === '') return ''
  const number = Number(value)
  if (!Number.isFinite(number)) return null
  return oneDecimal(unit === 'lb' ? lbToKg(number) : number)
}

/** What the weight field shows for a stored kg value in the given unit. */
export function weightForDisplay(weightKg, unit) {
  if (weightKg === '' || weightKg == null) return ''
  const kg = Number(weightKg)
  return oneDecimal(unit === 'lb' ? kgToLb(kg) : kg)
}

/** The stored cm string once both feet and inches are filled in; otherwise null. */
export function heightFromFeetInches(feet, inches) {
  if (feet === '' || inches === '') return null
  return oneDecimal(feetInchesToCm(feet, inches))
}

/** Adds the value to the list, or removes it if it is there. */
export function toggleListValue(list, value) {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value]
}

/** Props that mark a field invalid and link it to its error message. */
export function invalidProps(errors, key) {
  return errors[key]
    ? { 'aria-invalid': true, 'aria-describedby': `profile-${key}-error` }
    : { 'aria-invalid': undefined }
}
