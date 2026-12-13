import { ACTIVITY_LEVELS, TRAINING_OPTIONS, goalOptionsFor, isMinor } from '@shared/profile'

/** Activity level, training and weight goal. `set(key)` returns a change handler for that field. */
export default function LifestyleFields({ form, set }) {
  // No weight-loss target under 18 (plan task H8); an older "lose" choice shows,
  // and is saved, as "maintain".
  const minor = isMinor(form.age)
  const goal = minor && form.goal === 'lose' ? 'maintain' : form.goal
  return (
    <fieldset className="profile__card">
      <legend>Lifestyle</legend>
      <label className="profile__field">
        Activity level
        <select value={form.activityLevel} onChange={set('activityLevel')}>
          {ACTIVITY_LEVELS.map((a) => (
            <option key={a.value} value={a.value}>
              {a.label} - {a.description}
            </option>
          ))}
        </select>
      </label>
      <label className="profile__field">
        Training
        <select value={form.training ?? 'general'} onChange={set('training')}>
          {TRAINING_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label} - {option.description}
            </option>
          ))}
        </select>
      </label>
      <span className="profile__label">Weight goal</span>
      <div
        className="profile__radios"
        role="radiogroup"
        aria-label="Weight goal"
        aria-describedby={minor ? 'profile-goal-minor' : undefined}
      >
        {goalOptionsFor(form.age).map((g) => (
          <label
            key={g.value}
            className="profile__radio profile__radio--card"
            title={g.description}
          >
            <input
              type="radio"
              name="goal"
              value={g.value}
              checked={goal === g.value}
              onChange={set('goal')}
            />
            {g.label}
          </label>
        ))}
      </div>
      {minor && (
        <p id="profile-goal-minor" className="profile__field-hint">
          {
            'Under 18 your body is still growing, so targets are set to support that and weight-loss targets are not offered. A doctor, school nurse or campus health service can help with any questions about weight.'
          }
        </p>
      )}
    </fieldset>
  )
}
