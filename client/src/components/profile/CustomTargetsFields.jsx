import { useEffect, useMemo, useRef } from 'react'
import { CUSTOM_TARGETS } from '@shared/profile'
import { invalidProps } from '@/data/profileForm'
import { calorieAndMacroTargets } from '@shared/requirements'
import { formatNumber } from '@shared/locale'
import FieldError from './FieldError'

/**
 * The student's own calorie and macro targets. Each one is optional: blank
 * uses the calculated target, shown as the placeholder. Open by default only
 * when one is already set, so most students never need to look at it.
 */
export default function CustomTargetsFields({ form, set, errors }) {
  const targets = useMemo(() => calorieAndMacroTargets(form), [form])
  const anySet = CUSTOM_TARGETS.some(({ key }) => form[key] !== '' && form[key] != null)
  const hasError = CUSTOM_TARGETS.some(({ key }) => errors[key])
  // Opened from code, never closed: an `open` prop would snap shut when the
  // last field is cleared mid-edit.
  const card = useRef(null)
  const openAtStart = useRef(anySet)
  useEffect(() => {
    if ((openAtStart.current || hasError) && card.current) card.current.open = true
  }, [hasError])
  return (
    <details ref={card} className="profile__card profile__custom">
      <summary className="profile__custom-summary">
        Your own targets <span className="profile__custom-optional">(optional)</span>
      </summary>
      <p id="profile-custom-hint" className="profile__hint">
        Set any of these if a coach, doctor or dietitian gave you numbers. Leave a field blank to
        use the calculated target; calculated macros adjust to fit the ones you set.
      </p>
      <div className="profile__grid profile__custom-grid">
        {CUSTOM_TARGETS.map(({ key, nutrient, label, unit, min, max }) => {
          const calculated = targets?.calculated[nutrient]
          const errorId = `profile-${key}-error`
          return (
            <div className="profile__field" key={key}>
              <label htmlFor={`profile-${key}`} className="profile__label">
                {label} ({unit})
              </label>
              <input
                id={`profile-${key}`}
                type="number"
                min={min}
                max={max}
                inputMode="numeric"
                value={form[key] ?? ''}
                onChange={set(key)}
                placeholder={
                  Number.isFinite(calculated) ? `Calculated: ${formatNumber(calculated)}` : 'Blank'
                }
                {...invalidProps(errors, key)}
                aria-describedby={
                  errors[key] ? `profile-custom-hint ${errorId}` : 'profile-custom-hint'
                }
              />
              <FieldError id={errorId} message={errors[key]} />
            </div>
          )
        })}
      </div>
    </details>
  )
}
