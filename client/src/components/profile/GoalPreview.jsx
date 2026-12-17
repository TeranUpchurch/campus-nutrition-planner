import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { ROUTES } from '@/utils/navigation'
import { isProfileComplete, normalizeProfile } from '@shared/profile'
import { calorieAndMacroTargets, energyBreakdown, microTargets } from '@shared/requirements'
import { NUTRIENTS } from '@shared/nutrients'
import { formatNumber } from '@shared/locale'

const PREVIEW_IDS = ['protein', 'fat', 'carbs', 'iron', 'calcium', 'vitaminD', 'vitaminC', 'sodium']

/** The calorie, macro and selected micronutrient targets for the form as typed. */
export default function GoalPreview({ form }) {
  const normalized = useMemo(() => normalizeProfile(form), [form])
  const complete = isProfileComplete(form)
  const energy = useMemo(() => energyBreakdown(normalized), [normalized])
  const macros = useMemo(() => calorieAndMacroTargets(normalized), [normalized])
  const micros = useMemo(() => microTargets(normalized, {}), [normalized])
  if (!complete || !macros) return null
  // Hand-set macros can add up to more or less than the calories; say so.
  const macroGap = macros.macroCalories - macros.calories
  const showGap = Math.abs(macroGap) > macros.calories * 0.05
  return (
    <section className="profile__preview" aria-label="Your calculated daily goals">
      <h2 className="profile__preview-title">Your daily targets</h2>
      <p className="profile__preview-energy">
        {formatNumber(macros.calories)} kcal/day
        {macros.custom.calories ? (
          <span className="profile__preview-math">
            (your own target; calculated {formatNumber(energy.calorieGoal)})
          </span>
        ) : (
          <span className="profile__preview-math">
            (BMR {formatNumber(energy.bmr)} x activity = TDEE {formatNumber(energy.tdee)}
            {energy.adjustment !== 0 &&
              ` ${energy.adjustment > 0 ? '+' : ''}${energy.adjustment} goal`}
            {energy.floored && `; raised to the ${formatNumber(energy.calorieGoal)} kcal minimum`})
          </span>
        )}
      </p>
      {showGap && (
        <p className="profile__custom-note" role="status">
          Your macros add up to {formatNumber(macros.macroCalories)} kcal,{' '}
          {formatNumber(Math.abs(macroGap))} kcal {macroGap > 0 ? 'more' : 'less'} than your calorie
          target.
        </p>
      )}
      <ul className="profile__preview-list">
        {PREVIEW_IDS.map((id) => {
          const meta = NUTRIENTS[id]
          const value =
            id === 'protein'
              ? macros.protein
              : id === 'fat'
                ? macros.fat
                : id === 'carbs'
                  ? macros.carbs
                  : micros[id]
          if (!Number.isFinite(value)) return null
          // Protein and carbs also per kg of body weight, as sports-nutrition
          // guidance states them.
          const perKg =
            (id === 'protein' || id === 'carbs') && normalized.weightKg > 0
              ? value / normalized.weightKg
              : null
          const own = macros.custom[id]
          return (
            <li key={id} className="profile__preview-item">
              <span>
                {meta.label}
                {own && <span className="profile__preview-own"> · your own</span>}
              </span>
              <strong>
                {formatNumber(value)} {meta.unit}
                {perKg !== null && (
                  <span className="profile__preview-per-kg">
                    {' '}
                    · {formatNumber(perKg, { maximumFractionDigits: 1 })} g/kg
                  </span>
                )}
              </strong>
            </li>
          )
        })}
      </ul>
      <p className="profile__preview-note">
        Based on current sports-nutrition research for healthy adults. These are planning estimates,
        not medical advice: with a medical condition such as kidney disease, during pregnancy, or
        with a history of disordered eating, check with a doctor or registered dietitian first.
      </p>
      <p className="profile__preview-note">
        Full breakdown (all 33 nutrients) updates on the Dashboard after you save.{' '}
        <Link to={ROUTES.HELP}>How these are worked out</Link>
      </p>
    </section>
  )
}
