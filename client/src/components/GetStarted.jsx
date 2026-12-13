import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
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
import { t } from '@/i18n'

function storedSchool() {
  try {
    return diningSchool(localStorage.getItem(SCHOOL_STORAGE_KEY))
  } catch {
    return null
  }
}

/**
 * First-visit setup on the Dashboard (plan task H5): pick a school for instant
 * menus and plans, then an optional short profile with a live preview of the
 * targets. Shown until both are done; "Not now" hides it for this visit only
 * (no new stored setting).
 */
export default function GetStarted() {
  const { profile, saveProfile } = useProfile()
  const { showToast } = useToast()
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
      setSchoolError(t('start.schoolMissing'))
      return
    }
    try {
      localStorage.setItem(SCHOOL_STORAGE_KEY, next.id)
      // Tell this tab's planner and calendar date, which listen for storage changes.
      window.dispatchEvent(new StorageEvent('storage', { key: SCHOOL_STORAGE_KEY }))
      setSchoolError('')
    } catch {
      setSchoolError(t('start.schoolNotSaved'))
    }
    setSchool(next)
  }

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }))
  const setValue = (key) => (value) => setForm((current) => ({ ...current, [key]: value }))
  const savePersonal = (event) => {
    event.preventDefault()
    const found = validateProfile(form)
    setErrors(found)
    if (Object.keys(found).length) {
      setStatus(t('profile.fixFields', { count: Object.keys(found).length }))
      focusFirstInvalid(formRef.current)
      return
    }
    saveProfile(form)
    setStatus('')
    // The card closes once both steps are done, so the confirmation is a toast.
    showToast({ message: t('start.saved') })
  }

  return (
    <section className="get-started" aria-labelledby="get-started-heading">
      <div className="get-started__top">
        <h2 id="get-started-heading">{t('start.heading')}</h2>
        <button type="button" className="get-started__later" onClick={() => setHidden(true)}>
          {t('start.notNow')}
        </button>
      </div>

      <div className="get-started__step">
        <h3>{t('start.schoolHeading')}</h3>
        {school ? (
          <p className="get-started__done">
            <AppIcon name="leaf" size={16} />
            <span>
              {t('start.schoolChosen', { school: school.name })}{' '}
              <Link to={ROUTES.DINING}>{t('start.seeMenu')}</Link>
              {' · '}
              <Link to={ROUTES.MEAL_PLAN}>{t('start.seePlan')}</Link>
            </span>
          </p>
        ) : (
          <form className="get-started__school" onSubmit={chooseSchool} noValidate>
            <label htmlFor="start-school">{t('start.schoolLabel')}</label>
            <div className="get-started__row">
              <select
                id="start-school"
                value={choice}
                onChange={(event) => setChoice(event.target.value)}
                aria-invalid={Boolean(schoolError)}
                aria-describedby={schoolError ? 'start-school-error' : undefined}
              >
                <option value="">{t('start.schoolPlaceholder')}</option>
                {DINING_SCHOOL_OPTIONS.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.name}
                  </option>
                ))}
              </select>
              <button type="submit" className="get-started__primary">
                {t('start.schoolSave')}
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
          <h3 id="start-personal-heading">{t('start.personalHeading')}</h3>
          <p className="get-started__note">{t('start.personalNote')}</p>
          <div className="get-started__fields">
            <div className="profile__field">
              <label htmlFor="start-age" className="profile__label">
                {t('start.age')}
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
                {t('start.sex')}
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
              ? t('start.preview', { calories: preview.calories, protein: preview.protein })
              : t('start.previewEmpty')}
          </p>
          <div className="get-started__row">
            <button type="submit" className="get-started__primary">
              {t('start.personalSave')}
            </button>
            <Link to={ROUTES.PROFILE}>{t('start.moreOptions')}</Link>
          </div>
          <p className="profile__status" role="status">
            {status}
          </p>
        </form>
      )}
    </section>
  )
}
