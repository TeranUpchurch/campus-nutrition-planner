import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { formatCalories } from '@shared/foodLog'
import useAuth from '@/hooks/useAuth'
import api from '@/services/api'
import { ROUTES } from '@/utils/navigation'
import { formatNumber } from '@shared/locale'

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
      setState({ status: 'error', message: 'Describe what you ate first.', foods: [] })
      document.getElementById('ai-text')?.focus()
      return
    }
    requestRef.current?.abort()
    const controller = new AbortController()
    requestRef.current = controller
    setState({ status: 'loading', message: 'Asking the AI for an estimate…', foods: [] })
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
        message: foods.length
          ? foods.length === 1
            ? `Here is ${formatNumber(foods.length)} estimate. Choose it to check and add it.`
            : `Here are ${formatNumber(foods.length)} estimates. Choose one to check and add it.`
          : 'No foods were found in that description. Try naming the foods.',
        foods,
      })
    } catch (error) {
      if (!controller.signal.aborted)
        setState({
          status: 'error',
          message:
            error?.message ||
            'The AI estimate did not work this time. You can enter the food below.',
          foods: [],
        })
    }
  }

  return (
    <section className="log-food__ai" aria-labelledby="ai-heading">
      <h3 id="ai-heading">{'Describe it and get an AI estimate'}</h3>
      <p className="log-food__ai-notice">
        {
          'What you type here is sent to Anthropic’s Claude AI to estimate nutrition. Do not include your name or other personal details. Estimates are approximate: check each one before you add it.'
        }
      </p>
      {user ? (
        <form className="log-food__ai-form" onSubmit={submit} noValidate>
          <div className="log-food__field">
            <label htmlFor="ai-text">{'What did you eat?'}</label>
            <textarea
              id="ai-text"
              rows={2}
              maxLength={TEXT_LIMIT}
              value={text}
              placeholder={'e.g. a turkey sandwich, an apple and a latte'}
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
            {'Estimate with AI'}
          </button>
        </form>
      ) : (
        <p className="log-food__ai-signin">
          <Link to={ROUTES.LOGIN}>{'Sign in to use AI estimates'}</Link>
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
                <strong>{food.name}</strong> · {food.serving} · {'about'}{' '}
                {formatCalories(food.nutrients.calories)} kcal
              </span>
              <button
                type="button"
                className="log-food__secondary"
                onClick={() => onPick({ ...food, ingredients: '' })}
              >
                {'Check and add'}
                <span className="log-food__sr-only"> ({food.name})</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
