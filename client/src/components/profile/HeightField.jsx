import { useState } from 'react'
import { HEIGHT_UNITS, cmToFtIn } from '@shared/profile'
import { heightFromFeetInches, invalidProps } from '@/data/profileForm'
import FieldError from './FieldError'

/**
 * Height in cm or feet and inches. The form always stores cm (`heightCm`); the
 * unit and the feet/inches text live here. The page remounts this field (with a
 * new key) to reset it.
 */
export default function HeightField({ heightCm, errors, onChange }) {
  const [heightUnit, setHeightUnit] = useState('cm')
  const [heightFt, setHeightFt] = useState('')
  const [heightIn, setHeightIn] = useState('')
  const changeFeetInches = (feet, inches) => {
    const cm = heightFromFeetInches(feet, inches)
    if (cm !== null) onChange(cm)
  }
  return (
    <div className="profile__field">
      <span className="profile__label">
        <span id="profile-height-label">Height ({heightUnit === 'cm' ? 'cm' : 'ft/in'})</span>
        <span className="profile__unit-toggle" role="group" aria-label="Height units">
          {HEIGHT_UNITS.map((unit) => (
            <button
              key={unit}
              type="button"
              className={heightUnit === unit ? 'is-active' : ''}
              aria-pressed={heightUnit === unit}
              onClick={() => {
                if (unit === 'ftin' && heightCm !== '') {
                  const { feet, inches } = cmToFtIn(heightCm)
                  setHeightFt(String(feet))
                  setHeightIn(String(inches))
                }
                setHeightUnit(unit)
              }}
            >
              {unit === 'cm' ? 'cm' : 'ft/in'}
            </button>
          ))}
        </span>
      </span>
      {heightUnit === 'cm' ? (
        <input
          type="number"
          min="120"
          max="230"
          inputMode="decimal"
          aria-labelledby="profile-height-label"
          value={heightCm}
          onChange={(e) => onChange(e.target.value)}
          placeholder="e.g. 175"
          {...invalidProps(errors, 'heightCm')}
        />
      ) : (
        <span className="profile__split">
          <input
            type="number"
            min="3"
            max="8"
            inputMode="numeric"
            aria-label="Height feet"
            {...invalidProps(errors, 'heightCm')}
            value={heightFt}
            placeholder="e.g. 5"
            onChange={(e) => {
              setHeightFt(e.target.value)
              changeFeetInches(e.target.value, heightIn)
            }}
          />
          <input
            type="number"
            min="0"
            max="11.9"
            inputMode="decimal"
            aria-label="Height inches"
            {...invalidProps(errors, 'heightCm')}
            value={heightIn}
            placeholder="e.g. 9"
            onChange={(e) => {
              setHeightIn(e.target.value)
              changeFeetInches(heightFt, e.target.value)
            }}
          />
        </span>
      )}
      <FieldError id="profile-heightCm-error" message={errors.heightCm} />
    </div>
  )
}
