/**
 * One collapsible micronutrient group card, e.g. "Water-Soluble Vitamins".
 *
 * A native <details>/<summary> gives collapse/expand with zero JS state, full
 * keyboard + screen-reader support, and no extra dependencies.
 *
 * Data-driven: renders whatever `items` (built by `buildNutrientSections`)
 * it receives, so adding a nutrient later is a registry edit, not a UI edit.
 */
import NutrientProgressRow from '@/components/NutrientProgressRow'
import './MicronutrientGroup.css'

function MicronutrientGroup({ id, title, description, items, defaultOpen = true }) {
  return (
    <details className="micro-group" open={defaultOpen} id={`micro-group-${id}`}>
      <summary className="micro-group__summary">
        <span className="micro-group__title">{title}</span>
        <span className="micro-group__count" aria-label={`${items.length} nutrients`}>
          {items.length}
        </span>
        <span className="micro-group__chevron" aria-hidden="true">
          ▾
        </span>
      </summary>
      {description ? <p className="micro-group__description">{description}</p> : null}
      <dl className="micro-group__list">
        {items.map((item) => (
          <div key={item.id} className="micro-group__row">
            <NutrientProgressRow {...item} />
          </div>
        ))}
      </dl>
    </details>
  )
}

export default MicronutrientGroup
