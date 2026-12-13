import { DIET_PREFERENCES, FOCUS_OPTIONS, RESTRICTION_OPTIONS } from '@shared/profile'

/** Eating pattern, health focus and restrictions. */
export default function DietaryNeedsFields({ form, set, onToggleRestriction }) {
  return (
    <fieldset className="profile__card">
      <legend>Dietary needs</legend>
      <label className="profile__field">
        Eating pattern
        <select value={form.dietPreference} onChange={set('dietPreference')}>
          {DIET_PREFERENCES.map((d) => (
            <option key={d.value} value={d.value}>
              {d.label} - {d.description}
            </option>
          ))}
        </select>
      </label>
      <label className="profile__field">
        Health focus
        <select value={form.focus} onChange={set('focus')}>
          {FOCUS_OPTIONS.map((f) => (
            <option key={f.value} value={f.value}>
              {f.label} - {f.description}
            </option>
          ))}
        </select>
      </label>
      <span className="profile__label">Restrictions (check all that apply)</span>
      <div className="profile__checks">
        {RESTRICTION_OPTIONS.map((r) => (
          <label key={r.value} className="profile__check">
            <input
              type="checkbox"
              checked={form.restrictions.includes(r.value)}
              onChange={() => onToggleRestriction(r.value)}
            />
            {r.label}
          </label>
        ))}
      </div>
      <p className="profile__hint">
        Restrictions are saved for future dining-hall filtering and never block your goals. Menu
        labels can be incomplete, so with a food allergy always check with dining staff.
      </p>
    </fieldset>
  )
}
