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
import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ROUTES } from '@/utils/navigation'
import useProfile from '@/hooks/useProfile'
import useAuth from '@/hooks/useAuth'
import { useToast } from '@/hooks/useToast'
import { PROFILE_EMPTY, SEX_OPTIONS, validateProfile } from '@shared/profile'
import { invalidProps, toggleListValue } from '@/data/profileForm'
import { focusFirstInvalid } from '@/utils/formFocus'
import FieldError from '@/components/profile/FieldError'
import GoalPreview from '@/components/profile/GoalPreview'
import CustomTargetsFields from '@/components/profile/CustomTargetsFields'
import DataExport from '@/components/profile/DataExport'
import AccountSettings from '@/components/profile/AccountSettings'
import HeightField from '@/components/profile/HeightField'
import WeightField from '@/components/profile/WeightField'
import LifestyleFields from '@/components/profile/LifestyleFields'
import DietaryNeedsFields from '@/components/profile/DietaryNeedsFields'
import { formatNumber } from '@shared/locale'
import './Profile.css'

function Profile() {
  const { user } = useAuth()
  const { showToast } = useToast()
  const { profile: saved, saveProfile, clearProfile, savedAt } = useProfile()
  // `form.weightKg` and `form.heightCm` are ALWAYS canonical kg and cm. The
  // height and weight fields keep their own units and display text, so
  // switching units or typing never corrupts the stored value.
  const [form, setForm] = useState({ ...PROFILE_EMPTY, ...saved })
  // Clear remounts the height and weight fields, resetting their units.
  const [unitFieldsKey, setUnitFieldsKey] = useState(0)
  const [errors, setErrors] = useState({})
  const formRef = useRef(null)
  const [status, setStatus] = useState(savedAt ? 'Loaded your saved profile.' : '')
  // The saved profile this form was filled from, and whether the student has
  // changed anything since. A newer profile saved in another tab, or arriving by
  // device sync, replaces an untouched form; otherwise Save would write the
  // older values back over it on every device.
  const [base, setBase] = useState(saved)
  const [edited, setEdited] = useState(false)
  if (saved !== base) {
    setBase(saved)
    const next = { ...PROFILE_EMPTY, ...saved }
    if (!edited && JSON.stringify(next) !== JSON.stringify({ ...PROFILE_EMPTY, ...form })) {
      setForm(next)
      setUnitFieldsKey((key) => key + 1)
    }
  }

  const edit = (update) => {
    setEdited(true)
    setForm(update)
  }
  const set = (key) => (e) => edit((f) => ({ ...f, [key]: e.target.value }))
  const setValue = (key) => (value) => edit((f) => ({ ...f, [key]: value }))

  const toggleRestriction = (value) => {
    edit((f) => ({ ...f, restrictions: toggleListValue(f.restrictions, value) }))
  }

  const handleSave = (e) => {
    e.preventDefault()
    const errs = validateProfile(form)
    setErrors(errs)
    if (Object.keys(errs).length > 0) {
      const count = Object.keys(errs).length
      setStatus(
        count === 1
          ? `Fix ${formatNumber(count)} field, then save again.`
          : `Fix ${formatNumber(count)} fields, then save again.`,
      )
      focusFirstInvalid(formRef.current)
      return
    }
    const problem = saveProfile(form)
    if (problem) {
      setStatus(problem)
      return
    }
    setEdited(false)
    setStatus('Profile saved. Your daily targets on Today are now personalized.')
  }

  const handleReset = () => {
    const before = { form, edited, saved: savedAt ? saved : null }
    setForm({ ...PROFILE_EMPTY })
    setUnitFieldsKey((key) => key + 1)
    setErrors({})
    setEdited(false)
    clearProfile()
    setStatus('')
    // Clear sits beside Save on phones, so one wrong tap must not cost the profile.
    showToast({
      message: 'Profile cleared. Today is back to general targets.',
      actionLabel: 'Undo',
      onAction: () => {
        const problem = before.saved ? saveProfile(before.saved) : ''
        setForm(before.form)
        setEdited(before.edited || Boolean(problem))
        setUnitFieldsKey((key) => key + 1)
        showToast({ message: problem || 'Your profile is back.' })
      },
    })
  }

  return (
    <main className="profile" aria-labelledby="page-title">
      <h2 className="profile__title sr-only">Profile</h2>
      {/* Schedule left the tab bar (docs/UX_PLAN.md, U1); it's part of your setup. */}
      <p className="profile__related">
        Your class times are in <Link to={ROUTES.SCHEDULE}>your schedule</Link>, so meal plans fit
        around them.
      </p>
      {/* The account settings are below the long form (docs/UX_PLAN.md, U14). */}
      {user && (
        <p className="profile__related">
          <Link to={`${ROUTES.PROFILE}#account`}>Account, sync and password ↓</Link>
        </p>
      )}
      <form className="profile__form" onSubmit={handleSave} noValidate ref={formRef}>
        <fieldset className="profile__card">
          <legend>Body metrics</legend>
          <div className="profile__grid">
            {/* The error sits outside the <label> so it is not read as part of the name. */}
            <div className="profile__field">
              <label htmlFor="profile-age" className="profile__label">
                Age (years)
              </label>
              <input
                id="profile-age"
                type="number"
                min="14"
                max="100"
                inputMode="numeric"
                value={form.age}
                onChange={set('age')}
                placeholder="20"
                {...invalidProps(errors, 'age')}
                aria-describedby={
                  errors.age ? 'profile-age-hint profile-age-error' : 'profile-age-hint'
                }
              />
              <p id="profile-age-hint" className="profile__field-hint">
                14 to 100
              </p>
              <FieldError id="profile-age-error" message={errors.age} />
            </div>
            <div className="profile__field">
              <span className="profile__label">Sex (for DRI tables)</span>
              <div
                className="profile__radios"
                role="radiogroup"
                aria-label="Sex"
                {...invalidProps(errors, 'sex')}
              >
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
              <FieldError id="profile-sex-error" message={errors.sex} />
            </div>
          </div>
          <div className="profile__grid">
            <HeightField
              key={`height-${unitFieldsKey}`}
              heightCm={form.heightCm}
              errors={errors}
              onChange={setValue('heightCm')}
            />
            <WeightField
              key={`weight-${unitFieldsKey}`}
              weightKg={form.weightKg}
              errors={errors}
              onChange={setValue('weightKg')}
            />
          </div>
          <Link className="profile__weight-link" to={ROUTES.WEIGHT}>
            {'Keep a weight log (optional)'}
          </Link>
        </fieldset>

        <LifestyleFields form={form} set={set} />
        <DietaryNeedsFields form={form} set={set} onToggleRestriction={toggleRestriction} />
        <CustomTargetsFields form={form} set={set} errors={errors} />

        <GoalPreview form={form} />

        <div className="profile__actions">
          <button type="submit" className="profile__save">
            Save profile
          </button>
          <button type="button" className="profile__reset" onClick={handleReset}>
            Clear
          </button>
        </div>
        {/* Always mounted: a live region added together with its text is often not announced. */}
        <p className="profile__status" role="status">
          {status}
        </p>
      </form>
      <DataExport />
      <AccountSettings />
    </main>
  )
}

export default Profile
