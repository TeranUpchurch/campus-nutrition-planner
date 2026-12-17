import { useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import AppIcon from '@/components/AppIcon'
import FieldError from '@/components/profile/FieldError'
import HeightField from '@/components/profile/HeightField'
import WeightField from '@/components/profile/WeightField'
// The profile fields' styles. Since pages load separately (#44), the Dashboard
// must import them itself rather than rely on the Profile page being loaded.
import '@/pages/Profile.css'
import { DINING_SCHOOL_OPTIONS, SCHOOL_STORAGE_KEY } from '@/data/dining'
import { diningSchool } from '../../../shared/diningSchools.js'
import {
  PROFILE_EMPTY,
  SEX_OPTIONS,
  isProfileComplete,
  normalizeProfile,
  validateProfile,
} from '@shared/profile'
import { invalidProps } from '@/data/profileForm'
import { estimateTDEE, proteinTargetG } from '@shared/requirements'
import { useProfile } from '@/hooks/useProfile'
import { useToast } from '@/hooks/useToast'
import { focusFirstInvalid } from '@/utils/formFocus'
import { ROUTES } from '@/utils/navigation'
import { formatNumber } from '@shared/locale'

function storedSchool() {
  try {
    return diningSchool(localStorage.getItem(SCHOOL_STORAGE_KEY))
  } catch {
    return null
  }
}

/**
 * First-visit setup on the Dashboard: pick a school for instant
 * menus and plans, then an optional short profile with a live preview of the
 * targets. Shown until both are done; "Not now" hides it for this visit only
 * (no new stored setting).
 */
export default function GetStarted() {
  const { profile, saveProfile } = useProfile()
  const { showToast } = useToast()
  const navigate = useNavigate()
  const [school, setSchool] = useState(storedSchool)
  const [choice, setChoice] = useState('')
  const [schoolError, setSchoolError] = useState('')
  const [hidden, setHidden] = useState(false)
  const [form, setForm] = useState(() => ({ ...PROFILE_EMPTY, ...profile }))
  const [errors, setErrors] = useState({})
  const [status, setStatus] = useState('')
  const formRef = useRef(null)
  const profileDone = isProfileComplete(profile)
  const preview = useMemo(() => {
    if (!isProfileComplete(form)) return null
    const normalized = normalizeProfile(form)
    const calories = estimateTDEE(normalized)
    return { calories, protein: proteinTargetG(normalized, calories) }
  }, [form])

  if (hidden || (school && profileDone)) return null

  const chooseSchool = (event) => {
    event.preventDefault()
    const next = diningSchool(choice)
    if (!next) {
      setSchoolError('Choose your school from the list.')
      return
    }
    try {
      localStorage.setItem(SCHOOL_STORAGE_KEY, next.id)
      // Tell this tab's planner and calendar date, which listen for storage changes.
      window.dispatchEvent(new StorageEvent('storage', { key: SCHOOL_STORAGE_KEY }))
      setSchoolError('')
    } catch {
      setSchoolError('Your school could not be saved in this browser.')
      setSchool(next)
      return
    }
    setSchool(next)
    // The button says "Show my dining hall", so it opens the menu. The profile
    // step waits here on Today for when the student comes back.
    navigate(ROUTES.DINING, { viewTransition: true })
  }

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }))
  const setValue = (key) => (value) => setForm((current) => ({ ...current, [key]: value }))
  const savePersonal = (event) => {
    event.preventDefault()
    const found = validateProfile(form)
    setErrors(found)
    if (Object.keys(found).length) {
      setStatus(
        Object.keys(found).length === 1
          ? `Fix ${formatNumber(Object.keys(found).length)} field, then save again.`
          : `Fix ${formatNumber(Object.keys(found).length)} fields, then save again.`,
      )
      focusFirstInvalid(formRef.current)
      return
    }
    const problem = saveProfile(form)
    if (problem) {
      setStatus(problem)
      return
    }
    setStatus('')
    // The card closes once both steps are done, so the confirmation is a toast.
    showToast({ message: 'Saved. Your daily targets are now personalized.' })
  }

  return (
    <section className="get-started" aria-labelledby="get-started-heading">
      <div className="get-started__top">
        <h2 id="get-started-heading">{'Get started'}</h2>
        <button type="button" className="get-started__later" onClick={() => setHidden(true)}>
          {'Not now'}
        </button>
      </div>

      <div className="get-started__step">
        <h3>{'1. Where do you eat?'}</h3>
        {school ? (
          <p className="get-started__done">
            <AppIcon name="leaf" size={16} />
            <span>
              {`Menus and meal plans now use ${school.name}.`}{' '}
              <Link to={ROUTES.DINING}>{'See today’s menu'}</Link>
              {' · '}
              <Link to={ROUTES.MEAL_PLAN}>{'See your meal plan'}</Link>
            </span>
          </p>
        ) : (
          <form className="get-started__school" onSubmit={chooseSchool} noValidate>
            <label htmlFor="start-school">{'Your school'}</label>
            <div className="get-started__row">
              <select
                id="start-school"
                value={choice}
                onChange={(event) => setChoice(event.target.value)}
                aria-invalid={Boolean(schoolError)}
                aria-describedby={schoolError ? 'start-school-error' : undefined}
              >
                <option value="">{'Choose your school'}</option>
                {DINING_SCHOOL_OPTIONS.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.name}
                  </option>
                ))}
              </select>
              <button type="submit" className="get-started__primary">
                {'Show my dining hall'}
              </button>
            </div>
            <FieldError id="start-school-error" message={schoolError} />
          </form>
        )}
      </div>

      {!profileDone && (
        <form
          className="get-started__step"
          onSubmit={savePersonal}
          noValidate
          ref={formRef}
          aria-labelledby="start-personal-heading"
        >
          <h3 id="start-personal-heading">{'2. Personalize your targets (optional)'}</h3>
          <p className="get-started__note">
            {
              'Four quick answers turn the general targets into yours. You can add activity, eating pattern and more on your profile later.'
            }
          </p>
          <div className="get-started__fields">
            <div className="profile__field">
              <label htmlFor="start-age" className="profile__label">
                {'Age (years)'}
              </label>
              <input
                id="start-age"
                type="number"
                min="14"
                max="100"
                inputMode="numeric"
                value={form.age}
                onChange={set('age')}
                {...invalidProps(errors, 'age')}
              />
              <FieldError id="profile-age-error" message={errors.age} />
            </div>
            <div className="profile__field">
              <span className="profile__label" id="start-sex-label">
                {'Sex (for nutrient targets)'}
              </span>
              <div
                className="profile__radios"
                role="radiogroup"
                aria-labelledby="start-sex-label"
                {...invalidProps(errors, 'sex')}
              >
                {SEX_OPTIONS.map((option) => (
                  <label key={option.value} className="profile__radio">
                    <input
                      type="radio"
                      name="start-sex"
                      value={option.value}
                      checked={form.sex === option.value}
                      onChange={set('sex')}
                    />
                    {option.label}
                  </label>
                ))}
              </div>
              <FieldError id="profile-sex-error" message={errors.sex} />
            </div>
            <HeightField heightCm={form.heightCm} errors={errors} onChange={setValue('heightCm')} />
            <WeightField weightKg={form.weightKg} errors={errors} onChange={setValue('weightKg')} />
          </div>
          <p className="get-started__preview" aria-live="polite">
            {preview
              ? `Your targets: about ${formatNumber(preview.calories)} kcal and ${formatNumber(preview.protein)} g protein a day.`
              : 'Your targets appear here as you answer.'}
          </p>
          <div className="get-started__row">
            <button type="submit" className="get-started__primary">
              {'Save my targets'}
            </button>
            <Link to={ROUTES.PROFILE}>{'All profile options'}</Link>
          </div>
          <p className="profile__status" role="status">
            {status}
          </p>
        </form>
      )}
    </section>
  )
}
