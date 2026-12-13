import { useState } from 'react'
import { WEIGHT_UNITS } from '@shared/profile'
import { invalidProps, weightForDisplay, weightInputToKg } from '@/data/profileForm'
import FieldError from './FieldError'

/**
 * Weight in kg or lb. The form always stores kg (`weightKg`); what the input
 * shows lives here, so switching units or typing never corrupts the stored
 * value. The page remounts this field (with a new key) to reset it.
 */
export default function WeightField({ weightKg, errors, onChange }) {
  const [weightUnit, setWeightUnit] = useState('kg')
  const [weightDisplay, setWeightDisplay] = useState(
    weightKg !== '' && weightKg != null ? String(weightKg) : '',
  )
  const handleWeightInput = (e) => {
    setWeightDisplay(e.target.value)
    const kg = weightInputToKg(e.target.value, weightUnit)
    if (kg !== null) onChange(kg)
  }
  const switchWeightUnit = (next) => {
    if (next === weightUnit) return
    setWeightDisplay(weightForDisplay(weightKg, next))
    setWeightUnit(next)
  }
  return (
    <div className="profile__field">
      <span className="profile__label">
        <span id="profile-weight-label">Weight ({weightUnit})</span>
        <span className="profile__unit-toggle" role="group" aria-label="Weight units">
          {WEIGHT_UNITS.map((unit) => (
            <button
              key={unit}
              type="button"
              className={weightUnit === unit ? 'is-active' : ''}
              aria-pressed={weightUnit === unit}
              onClick={() => switchWeightUnit(unit)}
            >
              {unit}
            </button>
          ))}
        </span>
      </span>
      <input
        type="number"
        min="0"
        inputMode="decimal"
        aria-labelledby="profile-weight-label"
        value={weightDisplay}
        onChange={handleWeightInput}
        {...invalidProps(errors, 'weightKg')}
        placeholder={weightUnit === 'kg' ? 'e.g. 70' : 'e.g. 154'}
      />
      <FieldError id="profile-weightKg-error" message={errors.weightKg} />
    </div>
  )
}
