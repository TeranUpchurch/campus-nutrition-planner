import { Link } from 'react-router-dom'
import { ROUTES } from '@/utils/navigation'

export default function PlannerSettings({ planner }) {
  return (
    <div className="planner__settings">
      <div className="planner__settings-main">
        {/* Nothing about AI when the server has it switched off (the live site
          does, since it costs money). Guests can't use AI, so one link instead of
          a disabled box and its notice. Signed in, the notice stays next to the
          choice: it says what the AI receives. */}
        {!planner.aiAvailable ? null : planner.user ? (
          <>
            <label className="planner__ai">
              <input
                type="checkbox"
                checked={planner.useAI}
                disabled={planner.busy}
                onChange={(event) => planner.setUseAI(event.target.checked)}
                aria-describedby="planner-ai-notice"
              />
              Use AI recommendations
            </label>
            <p id="planner-ai-notice" className="planner__ai-notice">
              {
                'With AI on, your daily targets, eating pattern and focus, meal times and the day’s menu are sent to Anthropic’s Claude AI to choose meals. Your name, email, body measurements and schedule details are not sent.'
              }
            </p>
          </>
        ) : (
          <Link className="planner__signin" to={ROUTES.LOGIN}>
            Sign in for AI meal plans
          </Link>
        )}
      </div>
      {/* Its own column, anchored right: opening it widens the column to the
          left, so "Meal timing" stays exactly where it was. */}
      <details className="planner__timing-toggle">
        <summary>Meal timing</summary>
        <div className="planner__timing">
          <label>
            Time to eat
            <select
              disabled={planner.busy}
              value={planner.settings.duration}
              onChange={(event) =>
                planner.setSettings({ ...planner.settings, duration: Number(event.target.value) })
              }
            >
              {[15, 25, 30, 45, 60].map((value) => (
                <option value={value} key={value}>
                  {value} minutes
                </option>
              ))}
            </select>
          </label>
          <label>
            Schedule buffer
            <select
              disabled={planner.busy}
              value={planner.settings.buffer}
              onChange={(event) =>
                planner.setSettings({ ...planner.settings, buffer: Number(event.target.value) })
              }
            >
              {[0, 5, 10, 15, 20, 30].map((value) => (
                <option value={value} key={value}>
                  {value} minutes
                </option>
              ))}
            </select>
          </label>
        </div>
      </details>
    </div>
  )
}
