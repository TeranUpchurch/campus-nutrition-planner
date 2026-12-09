/**
 * The "Micronutrients" dashboard section: all four groups stacked.
 *
 * Thin wrapper on purpose — Dashboard hands it `sections` built by
 * `buildNutrientSections(totals, profile, undefined, personalizedGoals)`, and it maps each one to
 * a <MicronutrientGroup>. No data logic here, so future changes (search box,
 * "only show low nutrients" toggle, per-group charts) land in this one file
 * without touching the registry or the dashboard layout.
 *
 * `defaultOpen` controls whether groups start expanded.
 */
import MicronutrientGroup from '@/components/MicronutrientGroup'
import './MicronutrientSection.css'

function MicronutrientSection({ sections, defaultOpen = true }) {
  if (!sections || sections.length === 0) return null

  return (
    <div className="micro-section">
      {sections.map((section) => (
        <MicronutrientGroup key={section.id} {...section} defaultOpen={defaultOpen} />
      ))}
    </div>
  )
}

export default MicronutrientSection
