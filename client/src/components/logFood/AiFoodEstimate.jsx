import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { formatCalories } from '@shared/foodLog'
import useAuth from '@/hooks/useAuth'
import api from '@/services/api'
import { ROUTES } from '@/utils/navigation'
import { t } from '@/i18n'

const TEXT_LIMIT = 300

/**
 * Describe a meal and get AI estimates (plan task M14, text only, by the owner's
 * choice). Signed-in students only. Each estimate fills in the manual form to
 * check before it is logged, so nothing the AI says is saved unseen. The notice
 * says what is sent and to whom (S9); its wording waits for the owner's approval.
 */
export default function AiFoodEstimate({ onPick }) {
  const { user } = useAuth()
  const [enabled, setEnabled] = useState(null)
  const [text, setText] = useState('')
  const [state, setState] = useState({ status: 'idle', message: '', foods: [] })
  const requestRef = useRef(null)

  useEffect(() => {
    const controller = new AbortController()
    api
      .get('/food-estimate', { signal: controller.signal })
      .then(({ data }) => setEnabled(data?.enabled === true))
      .catch(() => {
        if (!controller.signal.aborted) setEnabled(false)
      })
    return () => {
      controller.abort()
      requestRef.current?.abort()
    }
  }, [])

  // Hidden when the server has no AI configured: nothing to offer.
  if (!enabled) return null

  const submit = async (event) => {
    event.preventDefault()
    const description = text.trim()
    if (!description) {
      setState({ status: 'error', message: t('ai.empty'), foods: [] })
      document.getElementById('ai-text')?.focus()
      return
    }
    requestRef.current?.abort()
    const controller = new AbortController()
    requestRef.current = controller
    setState({ status: 'loading', message: t('ai.loading'), foods: [] })
    try {
      const { data } = await api.post(
        '/food-estimate',
        { text: description },
        { signal: controller.signal, timeout: 20000 },
      )
      if (controller.signal.aborted) return
      const foods = Array.isArray(data?.foods) ? data.foods : []
      setState({
        status: foods.length ? 'done' : 'error',
        message: foods.length ? t('ai.found', { count: foods.length }) : t('ai.none'),
        foods,
      })
    } catch (error) {
      if (!controller.signal.aborted)
        setState({ status: 'error', message: error?.message || t('ai.failed'), foods: [] })
    }
  }

  return (
    <section className="log-food__ai" aria-labelledby="ai-heading">
      <h3 id="ai-heading">{t('ai.heading')}</h3>
      <p className="log-food__ai-notice">{t('ai.notice')}</p>
      {user ? (
        <form className="log-food__ai-form" onSubmit={submit} noValidate>
          <div className="log-food__field">
            <label htmlFor="ai-text">{t('ai.label')}</label>
            <textarea
              id="ai-text"
              rows={2}
              maxLength={TEXT_LIMIT}
              value={text}
              placeholder={t('ai.placeholder')}
              onChange={(event) => setText(event.target.value)}
              aria-invalid={state.status === 'error' && !state.foods.length && !text.trim()}
              aria-describedby="ai-status"
            />
          </div>
          <button
            type="submit"
            className="log-food__secondary"
            disabled={state.status === 'loading'}
          >
            {t('ai.submit')}
          </button>
        </form>
      ) : (
        <p className="log-food__ai-signin">
          <Link to={ROUTES.LOGIN}>{t('ai.signIn')}</Link>
        </p>
      )}
      <p
        id="ai-status"
        className={`log-food__ai-status${state.status === 'error' ? ' is-error' : ''}`}
        role="status"
      >
        {state.message}
      </p>
      {state.foods.length > 0 && (
        <ul className="log-food__ai-list">
          {state.foods.map((food, index) => (
            <li key={`${food.name}-${index}`}>
              <span>
                <strong>{food.name}</strong> · {food.serving} · {t('ai.about')}{' '}
                {formatCalories(food.nutrients.calories)} kcal
              </span>
              <button
                type="button"
                className="log-food__secondary"
                onClick={() => onPick({ ...food, ingredients: '' })}
              >
                {t('ai.check')}
                <span className="log-food__sr-only"> ({food.name})</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
