/**
 * Profile screen: body metrics -> personalized daily goals.
 *
 * - Typed inputs: age, height (cm or ft/in), weight (kg or lb).
 * - Dropdowns/radios: sex, activity level, weight goal, diet pattern,
 *   health focus. Checkboxes: dietary restrictions.
 * - Live preview: BMR/TDEE energy math + calorie/macro/micro targets from
 *   `data/requirements.js`, saved to localStorage via `useProfile`.
 * - Dashboard reads the same saved profile, so every goal personalizes
 *   with zero prop drilling (profile -> personalizedGoals -> builders).
 */
import { useMemo, useState } from 'react'
import useProfile from '@/hooks/useProfile'
import {
  ACTIVITY_LEVELS,
  DIET_PREFERENCES,
  FOCUS_OPTIONS,
  GOAL_OPTIONS,
  HEIGHT_UNITS,
  PROFILE_EMPTY,
  RESTRICTION_OPTIONS,
  SEX_OPTIONS,
  WEIGHT_UNITS,
  cmToFtIn,
  feetInchesToCm,
  isProfileComplete,
  kgToLb,
  lbToKg,
  normalizeProfile,
  validateProfile,
} from '@/data/profile'
import { energyBreakdown, macroTargetsG, microTargets } from '@/data/requirements'
import { NUTRIENTS } from '@/data/nutrients'
import './Profile.css'

const PREVIEW_IDS = ['protein', 'fat', 'carbs', 'iron', 'calcium', 'vitaminD', 'vitaminC', 'sodium']

function GoalPreview({ form }) {
  const normalized = useMemo(() => normalizeProfile(form), [form])
  const complete = isProfileComplete(form)
  const energy = useMemo(() => energyBreakdown(normalized), [normalized])
  const macros = useMemo(
    () => macroTargetsG(normalized, energy.calorieGoal),
    [normalized, energy.calorieGoal],
  )
  const micros = useMemo(() => microTargets(normalized, {}), [normalized])
  if (!complete) return null
  return (
    <section className="profile__preview" aria-label="Your calculated daily goals">
      <h3 className="profile__preview-title">Your daily targets</h3>
      <p className="profile__preview-energy">
        {energy.calorieGoal?.toLocaleString()} kcal/day
        <span className="profile__preview-math">
          (BMR {energy.bmr?.toLocaleString()} x activity = TDEE {energy.tdee?.toLocaleString()}
          {energy.adjustment !== 0 &&
            ` ${energy.adjustment > 0 ? '+' : ''}${energy.adjustment} goal`}
          )
        </span>
      </p>
      <ul className="profile__preview-list">
        {PREVIEW_IDS.map((id) => {
          const meta = NUTRIENTS[id]
          const value =
            id === 'protein'
              ? macros.protein
              : id === 'fat'
                ? macros.fat
                : id === 'carbs'
                  ? macros.carbs
                  : micros[id]
          if (!Number.isFinite(value)) return null
          return (
            <li key={id} className="profile__preview-item">
              <span>{meta.label}</span>
              <strong>
                {value} {meta.unit}
              </strong>
            </li>
          )
        })}
      </ul>
      <p className="profile__preview-note">
        Full breakdown (all 33 nutrients) updates on the Dashboard after you save.
      </p>
    </section>
  )
}

function FieldError({ message }) {
  if (!message) return null
  return (
    <p className="profile__error" role="alert">
      {message}
    </p>
  )
}

function Profile() {
  const { profile: saved, saveProfile, clearProfile, savedAt } = useProfile()
  // `form.weightKg` is ALWAYS canonical kg. `weightDisplay` is what the
  // input shows (kg or lb depending on the toggle) so switching units or
  // typing never corrupts the stored value. Same idea as heightCm.
  const [form, setForm] = useState({ ...PROFILE_EMPTY, ...saved })
  const [heightUnit, setHeightUnit] = useState('cm')
  const [heightFt, setHeightFt] = useState('')
  const [heightIn, setHeightIn] = useState('')
  const [weightUnit, setWeightUnit] = useState('kg')
  const [weightDisplay, setWeightDisplay] = useState(
    saved?.weightKg !== '' && saved?.weightKg != null ? String(saved.weightKg) : '',
  )
  const [errors, setErrors] = useState({})
  const [status, setStatus] = useState(savedAt ? 'Loaded your saved profile.' : '')

  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }))
  }

  // Weight input writes through the display value into canonical kg.
  const handleWeightInput = (e) => {
    const v = e.target.value
    setWeightDisplay(v)
    if (v === '') {
      setForm((f) => ({ ...f, weightKg: '' }))
      return
    }
    const n = Number(v)
    if (!Number.isFinite(n)) return
    const kg = weightUnit === 'lb' ? lbToKg(n) : n
    setForm((f) => ({ ...f, weightKg: String(Math.round(kg * 10) / 10) }))
  }

  const switchWeightUnit = (next) => {
    if (next === weightUnit) return
    if (form.weightKg !== '') {
      const kg = Number(form.weightKg)
      const shown = next === 'lb' ? kgToLb(kg) : kg
      setWeightDisplay(String(Math.round(shown * 10) / 10))
    } else {
      setWeightDisplay('')
    }
    setWeightUnit(next)
  }

  const toggleRestriction = (value) => {
    setForm((f) => ({
      ...f,
      restrictions: f.restrictions.includes(value)
        ? f.restrictions.filter((r) => r !== value)
        : [...f.restrictions, value],
    }))
  }

  const handleSave = (e) => {
    e.preventDefault()
    const errs = validateProfile(form)
    setErrors(errs)
    if (Object.keys(errs).length > 0) {
      setStatus('Fix the highlighted fields, then save again.')
      return
    }
    saveProfile(form)
    setStatus('Profile saved — Dashboard goals are now personalized.')
  }

  const handleReset = () => {
    setForm({ ...PROFILE_EMPTY })
    setHeightFt('')
    setHeightIn('')
    setWeightDisplay('')
    setWeightUnit('kg')
    setHeightUnit('cm')
    setErrors({})
    clearProfile()
    setStatus('Profile cleared — Dashboard is back to general targets.')
  }

  return (
    <main className="profile" aria-labelledby="page-title">
      <h2 className="profile__title">Profile</h2>
      <p className="profile__lede">
        Tell us about yourself once and every Dashboard goal — calories, macros, and all 29
        micronutrients — personalizes from current DRI guidance.
      </p>
      <form className="profile__form" onSubmit={handleSave} noValidate>
        <fieldset className="profile__card">
          <legend>Body metrics</legend>
          <div className="profile__grid">
            <label className="profile__field">
              Age (years)
              <input
                type="number"
                min="14"
                max="100"
                inputMode="numeric"
                value={form.age}
                onChange={set('age')}
                placeholder="20"
              />
              <FieldError message={errors.age} />
            </label>
            <div className="profile__field">
              <span className="profile__label">Sex (for DRI tables)</span>
              <div className="profile__radios" role="radiogroup" aria-label="Sex">
                {SEX_OPTIONS.map((o) => (
                  <label key={o.value} className="profile__radio">
                    <input
                      type="radio"
                      name="sex"
                      value={o.value}
                      checked={form.sex === o.value}
                      onChange={set('sex')}
                    />
                    {o.label}
                  </label>
                ))}
              </div>
              <FieldError message={errors.sex} />
            </div>
          </div>
          <div className="profile__grid">
            <div className="profile__field">
              <span className="profile__label">
                Height ({heightUnit === 'cm' ? 'cm' : 'ft/in'})
                <span className="profile__unit-toggle" role="group" aria-label="Height units">
                  {HEIGHT_UNITS.map((unit) => (
                    <button
                      key={unit}
                      type="button"
                      className={heightUnit === unit ? 'is-active' : ''}
                      onClick={() => {
                        if (unit === 'ftin' && form.heightCm !== '') {
                          const { feet, inches } = cmToFtIn(form.heightCm)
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
                  value={form.heightCm}
                  onChange={set('heightCm')}
                  placeholder="175"
                />
              ) : (
                <span className="profile__split">
                  <input
                    type="number"
                    min="3"
                    max="8"
                    inputMode="numeric"
                    aria-label="Height feet"
                    value={heightFt}
                    placeholder="5"
                    onChange={(e) => {
                      setHeightFt(e.target.value)
                      if (e.target.value !== '' && heightIn !== '') {
                        setForm((f) => ({
                          ...f,
                          heightCm: String(
                            Math.round(feetInchesToCm(e.target.value, heightIn) * 10) / 10,
                          ),
                        }))
                      }
                    }}
                  />
                  <input
                    type="number"
                    min="0"
                    max="11.9"
                    inputMode="decimal"
                    aria-label="Height inches"
                    value={heightIn}
                    placeholder="9"
                    onChange={(e) => {
                      setHeightIn(e.target.value)
                      if (heightFt !== '' && e.target.value !== '') {
                        setForm((f) => ({
                          ...f,
                          heightCm: String(
                            Math.round(feetInchesToCm(heightFt, e.target.value) * 10) / 10,
                          ),
                        }))
                      }
                    }}
                  />
                </span>
              )}
              <FieldError message={errors.heightCm} />
            </div>
            <div className="profile__field">
              <span className="profile__label">
                Weight ({weightUnit})
                <span className="profile__unit-toggle" role="group" aria-label="Weight units">
                  {WEIGHT_UNITS.map((unit) => (
                    <button
                      key={unit}
                      type="button"
                      className={weightUnit === unit ? 'is-active' : ''}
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
                value={weightDisplay}
                onChange={handleWeightInput}
                placeholder={weightUnit === 'kg' ? '70' : '154'}
              />
              <FieldError message={errors.weightKg} />
            </div>
          </div>
        </fieldset>

        <fieldset className="profile__card">
          <legend>Lifestyle</legend>
          <label className="profile__field">
            Activity level
            <select value={form.activityLevel} onChange={set('activityLevel')}>
              {ACTIVITY_LEVELS.map((a) => (
                <option key={a.value} value={a.value}>
                  {a.label} - {a.description}
                </option>
              ))}
            </select>
          </label>
          <span className="profile__label">Weight goal</span>
          <div className="profile__radios" role="radiogroup" aria-label="Weight goal">
            {GOAL_OPTIONS.map((g) => (
              <label
                key={g.value}
                className="profile__radio profile__radio--card"
                title={g.description}
              >
                <input
                  type="radio"
                  name="goal"
                  value={g.value}
                  checked={form.goal === g.value}
                  onChange={set('goal')}
                />
                {g.label}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="profile__card">
          <legend>Dietary needs</legend>
          <label className="profile__field">
            Eating pattern
            <select value={form.dietPreference} onChange={set('dietPreference')}>
              {DIET_PREFERENCES.map((d) => (
                <option key={d.value} value={d.value}>
                  {d.label} - {d.description}
                </option>
              ))}
            </select>
          </label>
          <label className="profile__field">
            Health focus
            <select value={form.focus} onChange={set('focus')}>
              {FOCUS_OPTIONS.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label} - {f.description}
                </option>
              ))}
            </select>
          </label>
          <span className="profile__label">Restrictions (check all that apply)</span>
          <div className="profile__checks">
            {RESTRICTION_OPTIONS.map((r) => (
              <label key={r.value} className="profile__check">
                <input
                  type="checkbox"
                  checked={form.restrictions.includes(r.value)}
                  onChange={() => toggleRestriction(r.value)}
                />
                {r.label}
              </label>
            ))}
          </div>
          <p className="profile__hint">
            Restrictions are saved for future dining-hall filtering and never block your goals.
          </p>
        </fieldset>

        <GoalPreview form={form} />

        <div className="profile__actions">
          <button type="submit" className="profile__save">
            Save profile
          </button>
          <button type="button" className="profile__reset" onClick={handleReset}>
            Clear
          </button>
        </div>
        {status !== '' && (
          <p className="profile__status" role="status">
            {status}
          </p>
        )}
      </form>
    </main>
  )
}

export default Profile
