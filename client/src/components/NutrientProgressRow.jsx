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
 * Rendered inside a list item (`<li>`): each row holds a label, a value and a
 * progress bar, which a description list (`<dl>`) does not allow.
 *
 * Props accept raw numbers; formatting keeps fractional amounts when needed so
 * "120 g" stays clean while "0.7 mg" and "0.0024 mg" keep their precision.
 */
import { getProgressFraction } from '@/data/nutrients'
import './NutrientProgressRow.css'
import { formatNumber } from '@/utils/format'

// 2 decimals, like the Dashboard's stat cards ("0.93 g", not "0.9324 g"), but 3
// significant digits for small amounts so "0.0024 mg" keeps its meaning.
function formatAmount(amount) {
  if (!Number.isFinite(amount)) return '0'
  return Math.abs(amount) >= 0.1 || amount === 0
    ? formatNumber(amount, { maximumFractionDigits: 2 })
    : formatNumber(amount, { maximumSignificantDigits: 3 })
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
        <span className="nutrient-row__label">{label}</span>
        <span className="nutrient-row__value">
          {known ? formatAmount(value) : '—'}{' '}
          {hasGoal ? (
            <>
              <span className="nutrient-row__sep">/ {formatAmount(goal)} </span>
              <span className="nutrient-row__unit">{unit}</span>
            </>
          ) : (
            <span className="nutrient-row__unit">{unit}</span>
          )}
        </span>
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
