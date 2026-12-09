import { Link } from 'react-router-dom'
import { ROUTES } from '@/utils/navigation'
import { t } from '@/i18n'

export default function PlannerSettings({ planner }) {
  return (
    <div className="planner__settings">
      <label className="planner__ai">
        <input
          type="checkbox"
          checked={planner.useAI}
          disabled={!planner.user || planner.busy}
          onChange={(event) => planner.setUseAI(event.target.checked)}
          aria-describedby="planner-ai-notice"
        />
        Use AI recommendations
      </label>
      {!planner.user && <Link to={ROUTES.LOGIN}>Sign in for AI</Link>}
      {/* What the AI receives (plan task S9; draft wording for the owner). */}
      <p id="planner-ai-notice" className="planner__ai-notice">
        {t('planner.aiNotice')}
      </p>
      <details>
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
