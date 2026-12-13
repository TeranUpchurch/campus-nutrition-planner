import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import PasswordMeter from '@/components/PasswordMeter'
import SyncStatus from '@/components/profile/SyncStatus'
import DeleteSyncedData from '@/components/profile/DeleteSyncedData'
import DeleteAccount from '@/components/profile/DeleteAccount'
import { passwordProblem } from '@shared/passwordStrength'
import useAuth from '@/hooks/useAuth'
import api from '@/services/api'
import { t } from '@/i18n'

const EMPTY = { currentPassword: '', newPassword: '', confirmPassword: '' }

/**
 * Account controls on Profile for signed-in students (plan task S7): change
 * the password (other devices are signed out) and sign out everywhere.
 */
export default function AccountSettings() {
  const { user, logout } = useAuth()
  const [form, setForm] = useState(EMPTY)
  const [fields, setFields] = useState({})
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [signOutError, setSignOutError] = useState('')
  const formRef = useRef(null)
  // Change password is folded until asked for (docs/UX_PLAN.md, U15).
  const [changeOpen, setChangeOpen] = useState(false)
  const changeOpener = useRef(null)
  const changeToggled = useRef(false)
  useEffect(() => {
    if (!changeToggled.current) return
    changeToggled.current = false
    if (changeOpen) formRef.current?.elements.currentPassword?.focus()
    else changeOpener.current?.focus()
  }, [changeOpen])
  const toggleChange = (open) => {
    changeToggled.current = true
    setChangeOpen(open)
  }
  // "/profile#account" (the header's account link) lands here (U14).
  const location = useLocation()
  const headingRef = useRef(null)
  useEffect(() => {
    if (location.hash !== '#account' || !user) return
    headingRef.current?.scrollIntoView({ block: 'start' })
    headingRef.current?.focus({ preventScroll: true })
  }, [location.key, location.hash, user])
  if (!user) return null

  const update = (event) => {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
    setFields((current) => ({ ...current, [name]: '' }))
  }
  const focusField = (name) => formRef.current?.elements[name]?.focus()

  const changePassword = async (event) => {
    event.preventDefault()
    if (busy) return
    setStatus('')
    const found = {}
    if (!form.currentPassword) found.currentPassword = t('account.currentMissing')
    if (form.newPassword.length < 12) found.newPassword = t('account.newShort')
    else {
      const problem = passwordProblem(form.newPassword, { email: user.email, name: user.name })
      if (problem) found.newPassword = problem
      else if (form.newPassword !== form.confirmPassword)
        found.confirmPassword = t('account.mismatch')
    }
    if (Object.keys(found).length) {
      setFields(found)
      focusField(Object.keys(found)[0])
      return
    }
    setBusy(true)
    try {
      await api.post('/auth/password', {
        currentPassword: form.currentPassword,
        newPassword: form.newPassword,
      })
      setForm(EMPTY)
      setFields({})
      setStatus(t('account.changed'))
      toggleChange(false)
    } catch (error) {
      const returned = error.data?.fields || {}
      setFields(returned)
      setStatus(Object.keys(returned).length ? '' : error.message)
      if (Object.keys(returned).length) focusField(Object.keys(returned)[0])
    } finally {
      setBusy(false)
    }
  }

  const signOutEverywhere = async () => {
    setSignOutError('')
    try {
      await logout({ everywhere: true })
    } catch (error) {
      setSignOutError(error.message || t('account.signOutFailed'))
    }
  }

  const field = (name, label, autoComplete) => (
    <div className="profile__field">
      <label htmlFor={`account-${name}`} className="profile__label">
        {label}
      </label>
      <input
        id={`account-${name}`}
        name={name}
        type="password"
        autoComplete={autoComplete}
        maxLength={128}
        value={form[name]}
        onChange={update}
        aria-invalid={Boolean(fields[name])}
        aria-describedby={
          fields[name]
            ? `account-${name}-error`
            : name === 'newPassword'
              ? 'account-password-hint'
              : undefined
        }
      />
      {fields[name] && (
        <p className="profile__error" id={`account-${name}-error`}>
          {fields[name]}
        </p>
      )}
    </div>
  )

  return (
    <section
      id="account"
      className="profile__data profile__account"
      aria-labelledby="account-heading"
    >
      <h2 id="account-heading" ref={headingRef} tabIndex={-1}>
        {t('account.heading')}
      </h2>
      <p>{t('account.signedInAs', { email: user.email })}</p>

      <SyncStatus />

      <div className="profile__account-password">
        <h3>{t('account.changeHeading')}</h3>
        {!changeOpen && (
          <button
            type="button"
            ref={changeOpener}
            className="profile__reset"
            aria-expanded="false"
            onClick={() => {
              setStatus('')
              toggleChange(true)
            }}
          >
            {t('account.changeOpen')}
          </button>
        )}
        {changeOpen && (
          <form
            ref={formRef}
            className="profile__account-form"
            onSubmit={changePassword}
            noValidate
          >
            {/* Lets password managers file the new password under the right account. */}
            <input
              type="email"
              name="username"
              autoComplete="username"
              value={user.email}
              readOnly
              hidden
            />
            {field('currentPassword', t('account.current'), 'current-password')}
            {field('newPassword', t('account.new'), 'new-password')}
            <PasswordMeter
              id="account-password-hint"
              password={form.newPassword}
              email={user.email}
              name={user.name}
              hideTips={Boolean(fields.newPassword)}
            />
            {field('confirmPassword', t('account.confirm'), 'new-password')}
            <p className="profile__field-hint">{t('account.changeNote')}</p>
            <button type="submit" className="profile__reset" disabled={busy}>
              {busy ? t('account.changing') : t('account.change')}
            </button>
            <button
              type="button"
              className="profile__reset"
              onClick={() => {
                setForm(EMPTY)
                setFields({})
                setStatus('')
                toggleChange(false)
              }}
            >
              {t('account.cancel')}
            </button>
          </form>
        )}
        {/* Outside the form, so "Password changed" stays after it folds away. */}
        <p className="profile__status" role="status">
          {status}
        </p>
      </div>

      <div className="profile__account-everywhere">
        <h3>{t('account.everywhereHeading')}</h3>
        <p>{t('account.everywhereNote')}</p>
        {confirming ? (
          <div
            className="profile__account-confirm"
            role="group"
            aria-label={t('account.everywhereHeading')}
          >
            <p>{t('account.everywhereConfirm')}</p>
            <button type="button" className="profile__reset" onClick={signOutEverywhere}>
              {t('account.everywhereYes')}
            </button>
            <button type="button" className="profile__reset" onClick={() => setConfirming(false)}>
              {t('account.cancel')}
            </button>
          </div>
        ) : (
          <button type="button" className="profile__reset" onClick={() => setConfirming(true)}>
            {t('account.everywhere')}
          </button>
        )}
        {signOutError && (
          <p className="profile__error" role="alert">
            {signOutError}
          </p>
        )}
      </div>

      <DeleteSyncedData />
      <DeleteAccount />
    </section>
  )
}
