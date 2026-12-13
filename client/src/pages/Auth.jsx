import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import AppIcon from '@/components/AppIcon'
import ThemeControl from '@/components/ThemeControl'
import useAuth from '@/hooks/useAuth'
import usePageTitle from '@/hooks/usePageTitle'
import { ROUTES } from '@/utils/navigation'
import './Auth.css'
import PasswordMeter from '@/components/PasswordMeter'
import { passwordProblem } from '@shared/passwordStrength'
import useSyncAvailable from '@/hooks/useSyncAvailable'

export default function Auth({ mode }) {
  const signup = mode === 'signup'
  usePageTitle(signup ? 'Create an account' : 'Sign in')
  const { user, authenticate } = useAuth()
  const location = useLocation()
  const from = location.state?.from
  const destination =
    typeof from === 'string' &&
    from.startsWith('/') &&
    !from.startsWith('//') &&
    !/^\/(login|signup)(?:[/?#]|$)/.test(from)
      ? from
      : ROUTES.DASHBOARD
  const [form, setForm] = useState({ name: '', email: '', password: '', confirmPassword: '' })
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [fields, setFields] = useState({})
  // Counts failed attempts, so each one moves focus to the message, even when the
  // text is the same as last time.
  const [failures, setFailures] = useState(0)
  const errorRef = useRef(null)
  // Set just before this page signs in, so only that sign-in gets a welcome.
  const [signingIn, setSigningIn] = useState(false)
  // Issue 58: say whether entries sync, from the server's sync switch.
  const syncOn = useSyncAvailable()
  // Focus after React has shown the message, including for screen reader users.
  // A requestAnimationFrame after the await could run before that render, and
  // then focus stayed on the page (found by the account e2e tests, issue 99).
  useEffect(() => {
    if (failures) errorRef.current?.focus()
  }, [failures])

  // `welcome` shows "you're signed in" once the app opens (U17), only right
  // after signing in here, not when a signed-in student opens /login.
  if (user)
    return <Navigate to={destination} replace state={signingIn ? { welcome: mode } : undefined} />

  const update = (event) => {
    const { name, value } = event.target
    setForm((previous) => ({ ...previous, [name]: value }))
    setFields((previous) => ({ ...previous, [name]: '' }))
  }
  const submit = async (event) => {
    event.preventDefault()
    if (busy) return
    setError('')
    setFields({})
    // The same easy-to-guess check the server makes (plan task S8), before sending.
    const problem =
      signup && form.password.length >= 12
        ? passwordProblem(form.password, { email: form.email, name: form.name })
        : ''
    if (problem) {
      setFields({ password: problem })
      event.currentTarget.elements.password.focus()
      return
    }
    if (signup && form.password !== form.confirmPassword) {
      setFields({ confirmPassword: 'Your passwords do not match.' })
      event.currentTarget.elements.confirmPassword.focus()
      return
    }
    setBusy(true)
    try {
      setSigningIn(true)
      await authenticate(mode, { name: form.name, email: form.email, password: form.password })
    } catch (failure) {
      setSigningIn(false)
      setError(failure.message || 'Please try again in a moment.')
      setFields(failure.data?.fields || {})
      setBusy(false)
      setFailures((count) => count + 1)
    }
  }

  const field = (name, label, options = {}) => (
    <div className="auth__field">
      <label htmlFor={`auth-${name}`}>{label}</label>
      <input
        id={`auth-${name}`}
        name={name}
        value={form[name]}
        onChange={update}
        required
        aria-invalid={Boolean(fields[name])}
        aria-describedby={
          fields[name]
            ? `auth-${name}-error`
            : name === 'password' && signup
              ? 'password-hint'
              : undefined
        }
        {...options}
      />
      {fields[name] && (
        <span className="auth__field-error" id={`auth-${name}-error`}>
          {fields[name]}
        </span>
      )}
    </div>
  )

  return (
    <main className="auth">
      {/* Keyboard users skip the decorative story panel and toolbar (issue 45). */}
      <a className="skip-link" href="#auth-form">
        Skip to {signup ? 'sign-up' : 'sign-in'} form
      </a>
      <section className="auth__story" aria-label="Campus Nutrition Planner">
        <Link to={ROUTES.DASHBOARD} className="auth__brand">
          <AppIcon name="leaf" size={28} />
          Campus Nutrition Planner
        </Link>
        <div className="auth__story-content">
          <p className="auth__eyebrow">A little planning. A better day.</p>
          {/* Decorative slogan, not a heading: the form's h1 is the page's first heading. */}
          <p className="auth__story-title">
            Good food.
            <br />
            Your kind of routine.
          </p>
          <p>Make room for eating well, between everything else on your calendar.</p>
          <div className="auth__routine" aria-hidden="true">
            <div className="auth__routine-top">
              <span>Your daily rhythm</span>
              <AppIcon name="sun" size={22} />
            </div>
            <div className="auth__routine-row">
              <span className="auth__routine-icon">
                <AppIcon name="apple" />
              </span>
              <div>
                <strong>A nourishing start</strong>
                <span>Meals that fit your day</span>
              </div>
              <span className="auth__routine-check">✓</span>
            </div>
            <div className="auth__routine-row">
              <span className="auth__routine-icon auth__routine-icon--beige">
                <AppIcon name="schedule" />
              </span>
              <div>
                <strong>Space for your routine</strong>
                <span>Classes, workouts, and you</span>
              </div>
            </div>
            <div className="auth__routine-progress">
              <span />
            </div>
            <p>Small steps, every day.</p>
          </div>
        </div>
        <p className="auth__story-footer">Made for life on campus.</p>
      </section>
      <section className="auth__panel" aria-labelledby="auth-title">
        <div className="auth__toolbar">
          <Link to={ROUTES.DASHBOARD} className="auth__back">
            ← Back to planner
          </Link>
          <ThemeControl />
        </div>
        <div className="auth__form-wrap" id="auth-form" tabIndex={-1}>
          <div className="auth__tabs" aria-label="Account access">
            <Link
              to={ROUTES.LOGIN}
              state={{ from: destination }}
              aria-current={!signup ? 'page' : undefined}
            >
              Sign in
            </Link>
            <Link
              to={ROUTES.SIGNUP}
              state={{ from: destination }}
              aria-current={signup ? 'page' : undefined}
            >
              Create account
            </Link>
          </div>
          <p className="auth__eyebrow">
            {signup ? 'Make yourself at home' : 'Your next good day starts here'}
          </p>
          <h1 id="auth-title">{signup ? 'A fresh start.' : 'Welcome back.'}</h1>
          <p className="auth__intro">
            {signup ? (
              <>
                Create your account to get started with your campus nutrition planner. Accounts are
                for students 18 and over. <Link to={ROUTES.PRIVACY}>How we handle your data</Link>
              </>
            ) : (
              'Sign in to your Campus Nutrition Planner account.'
            )}
          </p>
          <form onSubmit={submit} className="auth__form" aria-busy={busy}>
            {error && (
              <p className="auth__error" role="alert" tabIndex={-1} ref={errorRef}>
                {error}
              </p>
            )}
            <fieldset disabled={busy}>
              <legend className="auth__sr-only">
                {signup ? 'Create your account' : 'Sign in to your account'}
              </legend>
              {signup &&
                field('name', 'Your name', {
                  autoComplete: 'name',
                  maxLength: 80,
                  placeholder: 'Alex Chen',
                })}
              {field('email', 'Email address', {
                type: 'email',
                autoComplete: 'email',
                maxLength: 254,
                placeholder: 'you@example.com',
                autoCapitalize: 'none',
                spellCheck: false,
              })}
              <div className="auth__password">
                {field('password', 'Password', {
                  type: showPassword ? 'text' : 'password',
                  autoComplete: signup ? 'new-password' : 'current-password',
                  minLength: signup ? 12 : 1,
                  maxLength: 128,
                })}
                <button
                  className="auth__reveal"
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
              {signup && (
                <PasswordMeter
                  id="password-hint"
                  password={form.password}
                  email={form.email}
                  name={form.name}
                  hideTips={Boolean(fields.password)}
                />
              )}
              {signup &&
                field('confirmPassword', 'Confirm password', {
                  type: showPassword ? 'text' : 'password',
                  autoComplete: 'new-password',
                  maxLength: 128,
                })}
              <button type="submit" className="auth__submit">
                {busy
                  ? signup
                    ? 'Creating account…'
                    : 'Signing in…'
                  : signup
                    ? 'Create account'
                    : 'Sign in'}
                <AppIcon name="arrow" size={18} />
              </button>
            </fieldset>
          </form>
          <p className="auth__switch">
            {signup ? 'Already have an account?' : 'New around here?'}{' '}
            <Link to={signup ? ROUTES.LOGIN : ROUTES.SIGNUP} state={{ from: destination }}>
              {signup ? 'Sign in' : 'Create an account'}
            </Link>
          </p>
          {/* An account is optional (plan task H1): everything works as a guest. */}
          <p className="auth__guest">
            <Link to={destination}>
              Continue without an account <AppIcon name="arrow" size={16} />
            </Link>
          </p>
          <p className="auth__storage-note">
            {syncOn ? (
              'Your entries from the last 90 days are saved to your account, so they show up on any device where you sign in. Meal plans stay on each device.'
            ) : (
              <>
                You can sign in on any device, but your food log, profile, schedule, notes and other
                entries stay in the browser where you add them. They do not sync between devices
                yet.
              </>
            )}
          </p>
        </div>
        <p className="auth__panel-footer">Your campus. Your pace.</p>
      </section>
    </main>
  )
}
