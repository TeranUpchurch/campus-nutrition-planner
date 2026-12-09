/**
 * One nutrient row: label + "value / goal unit" + progress bar.
 *
 * Shared by the macro card (NutritionSummary) and every micronutrient group,
 * so all 33 nutrients look and behave the same. Goal-aware by design:
 * - `goal` is a number → shows "value / goal unit" + a clamped progress bar.
 * - `goal` is null/undefined → shows just "value unit" + a "No daily target"
 *   hint (used for Sulfur, which has no established Daily Value).
 * - `goalNote` (optional) becomes the row's `title` tooltip for units like
 *   "mg NE" or "mcg DFE" that need explaining.
 *
 * Props accept raw numbers; formatting keeps fractional amounts when needed so
 * "120 g" stays clean while "0.7 mg" keeps its precision.
 */
import { getProgressFraction } from '@/data/nutrients'
import './NutrientProgressRow.css'

function formatAmount(amount) {
  if (!Number.isFinite(amount)) return '0'
  return amount.toLocaleString('en-US', { maximumFractionDigits: 4 })
}

function NutrientProgressRow({ id, label, value, unit, goal, goalNote, known = true }) {
  const hasGoal = Number.isFinite(goal) && goal > 0
  const fraction = hasGoal ? getProgressFraction(value, goal) : 0
  const percent = Math.round(fraction * 100)

  return (
    <div
      className={`nutrient-row${id ? ` nutrient-row--${id}` : ''}`}
      title={goalNote ?? undefined}
    >
      <div className="nutrient-row__top">
        <dt className="nutrient-row__label">{label}</dt>
        <dd className="nutrient-row__value">
          {known ? formatAmount(value) : '—'}{' '}
          {hasGoal ? (
            <>
              <span className="nutrient-row__sep">/ {formatAmount(goal)} </span>
              <span className="nutrient-row__unit">{unit}</span>
            </>
          ) : (
            <span className="nutrient-row__unit">{unit}</span>
          )}
        </dd>
      </div>
      {!known ? (
        <p className="nutrient-row__no-goal">Not listed for your logged foods</p>
      ) : hasGoal ? (
        <div
          className="nutrient-row__bar"
          role="progressbar"
          aria-valuenow={Math.min(Math.max(value, 0), goal)}
          aria-valuemin={0}
          aria-valuemax={goal}
          aria-valuetext={`${formatAmount(value)} of ${formatAmount(goal)} ${unit}`}
          aria-label={`${label} progress: ${percent}% of daily goal`}
        >
          <div className="nutrient-row__fill" style={{ width: `${percent}%` }} />
        </div>
      ) : (
        <p className="nutrient-row__no-goal">No daily target set</p>
      )}
    </div>
  )
}

export default NutrientProgressRow
