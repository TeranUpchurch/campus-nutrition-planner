import AppIcon from '@/components/AppIcon'
import { formatAmount } from '@/data/foodLog'
import StarToggle from './StarToggle'

/**
 * Foods logged before (plan task H6). "Log to <meal>" saves the same servings to
 * the meal and date chosen above in one tap, with Undo; "Change" opens the review
 * form first. Without a chosen meal, the one-tap button opens the review instead.
 */
export default function RecentFoods({
  recent,
  mealName,
  onQuickLog,
  onRepeat,
  isStarred,
  onToggleStar,
}) {
  return (
    <section className="log-food__recent" aria-labelledby="recent-foods-heading">
      <h2 id="recent-foods-heading">Recent foods</h2>
      <p className="log-food__hint">
        {recent.length
          ? mealName
            ? `Have a usual? Log it to ${mealName.toLowerCase()} in one tap, or change it first.`
            : 'Have a usual? Log it again, then review your meal and servings.'
          : 'Foods you log will appear here for a quicker next time.'}
      </p>
      {recent.length > 0 && (
        <ul className="log-food__recent-list">
          {recent.map((entry) => (
            <li key={entry.id}>
              <div>
                <h3>{entry.name}</h3>
                <p>
                  {formatAmount(entry.servings)} × {entry.serving}
                </p>
                <span>
                  {entry.source === 'common'
                    ? 'USDA estimate'
                    : entry.source === 'dining'
                      ? entry.dining.cafeName
                      : 'Manual entry'}
                </span>
              </div>
              <div className="log-food__recent-actions">
                <button
                  className="log-food__quick-log"
                  type="button"
                  onClick={() => (mealName ? onQuickLog(entry) : onRepeat(entry))}
                >
                  <AppIcon name="plus" size={14} />
                  {mealName ? `Log to ${mealName}` : 'Log again'}
                  {/* The food, for screen readers; the spoken name starts with the visible text. */}
                  <span className="log-food__sr-only"> ({entry.name})</span>
                </button>
                {mealName && (
                  <button
                    className="log-food__secondary"
                    type="button"
                    onClick={() => onRepeat(entry)}
                    aria-label={`Change servings, then log ${entry.name}`}
                  >
                    Change
                  </button>
                )}
                {onToggleStar && (
                  <StarToggle entry={entry} starred={isStarred(entry)} onToggle={onToggleStar} />
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
