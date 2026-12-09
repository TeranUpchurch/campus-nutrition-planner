import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import useAuth from '@/hooks/useAuth'
import { useToast } from '@/hooks/useToast'
import { t } from '@/i18n'

/**
 * A short "you're signed in" after sign-up or sign-in (docs/UX_PLAN.md, U17),
 * or "Your account was deleted." after Delete my account.
 * The sign-in page sits outside the toast area, so it passes `welcome` in the
 * navigation state; this shows it once, then clears it so a reload or Back
 * does not repeat it.
 */
export default function WelcomeToast() {
  const location = useLocation()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { showToast } = useToast()
  const welcome = location.state?.welcome
  const deleted = location.state?.accountDeleted
  useEffect(() => {
    if (deleted && !user) showToast({ message: t('deleteAccount.done') })
    else if (welcome && user)
      showToast({
        message:
          welcome === 'signup'
            ? t('auth.welcomeNew', { name: user.name })
            : t('auth.welcomeBack', { name: user.name }),
      })
    else return
    const rest = { ...location.state }
    delete rest.welcome
    delete rest.accountDeleted
    navigate(location.pathname + location.search + location.hash, {
      replace: true,
      state: Object.keys(rest).length ? rest : null,
    })
    // Runs once per arrival with the flag.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [welcome, deleted, user])
  return null
}
