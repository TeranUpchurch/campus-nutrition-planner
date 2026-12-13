import { Link } from 'react-router-dom'
import { useState } from 'react'
import AppIcon from '@/components/AppIcon'
import { useDiningFood } from '@/hooks/useDiningFood'
import { foodPageUrl } from '@shared/foodLog'

// Calories sit under the name, like a menu line; the three macros follow in one
// row (docs/REDESIGN_PLAN.md, phase D).
const SUMMARY_NUTRIENTS = [
  { id: 'proteinContent', label: 'Protein', unit: 'g' },
  { id: 'carbohydrateContent', label: 'Carbs', unit: 'g' },
  { id: 'fatContent', label: 'Fat', unit: 'g' },
]

function DiningFoodCard({ item: preview, location, logTo, onLog }) {
  const [open, setOpen] = useState(false)
  const [logging, setLogging] = useState(false)
  // A plain tap logs in place; a modified click (new tab) still opens the review.
  const quickLog = async (event) => {
    if (!onLog || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    if (logging) return
    setLogging(true)
    try {
      await onLog()
    } finally {
      setLogging(false)
    }
  }
  const { food: item, loading, error, retry } = useDiningFood(preview, location, open)
  const serving = item.nutrition.find((nutrient) => nutrient.id === 'servingSize')
  const nutrients = item.nutrition.filter((nutrient) => nutrient.id !== 'servingSize')
  const calories = nutrients.find((nutrient) => nutrient.id === 'calories')
  const subtitle = [
    calories && `${calories.value} ${calories.unit || 'kcal'}`,
    serving && `${serving.value} ${serving.unit} serving`,
  ].filter(Boolean)
  return (
    <article className="dining-food">
      {/* Compact card: name and the Log button share the top row. */}
      <div className="dining-food__heading">
        <div className="dining-food__title">
          <h5>{item.name}</h5>
          {(subtitle.length > 0 || item.price) && (
            <p className="dining-food__kcal">
              {subtitle.join(' · ')}
              {item.price && (
                <span className="dining-food__price">
                  {subtitle.length > 0 ? ' · ' : ''}
                  {item.price}
                </span>
              )}
            </p>
          )}
        </div>
        {logTo && (
          <Link
            className="dining-food__log"
            to={logTo}
            aria-label={`Log ${item.name}`}
            aria-disabled={logging || undefined}
            onClick={quickLog}
          >
            <AppIcon name="plus" size={16} />
            Log
          </Link>
        )}
      </div>
      {item.subStation && <p className="dining-food__substation">{item.subStation}</p>}
      {item.description && <p className="dining-food__description">{item.description}</p>}
      {item.labels.length > 0 && (
        <div className="dining-food__meta">
          <ul className="dining-food__labels" aria-label="Published dietary and allergen labels">
            {item.labels.map((label) => (
              <li key={label}>{label}</li>
            ))}
          </ul>
        </div>
      )}
      {nutrients.length > 0 ? (
        <dl className="dining-food__macros">
          {SUMMARY_NUTRIENTS.map((meta) => {
            const nutrient = nutrients.find((value) => value.id === meta.id)
            return (
              <div key={meta.id}>
                <dt>{meta.label}</dt>
                <dd>
                  {nutrient ? `${nutrient.value} ${nutrient.unit || meta.unit}` : 'Not listed'}
                </dd>
              </div>
            )
          })}
        </dl>
      ) : (
        <p className="dining-food__missing">
          {item.detailUrl
            ? 'See food details for published nutrition.'
            : 'Nutrition not published for this item.'}
        </p>
      )}
      <details
        className="dining-food__details"
        onToggle={(event) => setOpen(event.currentTarget.open)}
      >
        <summary>
          Nutrition &amp; ingredients<span className="dining__sr-only"> for {item.name}</span>
        </summary>
        <div className="dining-food__details-content">
          {loading && <p role="status">Loading published nutrition…</p>}
          {error && (
            <p role="status">
              {error}{' '}
              <button type="button" onClick={retry}>
                Retry
              </button>
            </p>
          )}
          <h6>Ingredients</h6>
          <p>{item.ingredients || 'Ingredients not published for this item.'}</p>
          <h6>Published nutrition</h6>
          {serving && (
            <p>
              Per {serving.value} {serving.unit} serving
            </p>
          )}
          {nutrients.length > 0 ? (
            <table className="dining-food__nutrition">
              <caption className="dining__sr-only">Published nutrition for {item.name}</caption>
              <thead>
                <tr>
                  <th scope="col">Nutrient</th>
                  <th scope="col">Amount</th>
                </tr>
              </thead>
              <tbody>
                {nutrients.map((nutrient) => (
                  <tr key={nutrient.id}>
                    <th scope="row">{nutrient.label}</th>
                    <td>
                      {nutrient.value} {nutrient.unit || (nutrient.id === 'calories' ? 'kcal' : '')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : !loading && !error ? (
            <p>Nutrition not published for this item.</p>
          ) : null}
          {foodPageUrl(item) && (
            <a
              className="dining-food__source"
              href={foodPageUrl(item)}
              target="_blank"
              rel="noreferrer"
            >
              Official food details ↗
            </a>
          )}
          {item.labels.length > 0 && (
            <p>
              <strong>Published labels:</strong> {item.labels.join(', ')}
            </p>
          )}
          {item.sizes.length > 0 && (
            <>
              <h6>Sizes &amp; prices</h6>
              <ul className="dining-food__sizes">
                {item.sizes.map((size, index) => (
                  <li key={index}>
                    {size.label}
                    {Number(size.portion) > 0 ? ` (${size.portion} ${size.unit})` : ''}
                    {size.price ? `: ${size.price}` : ''}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </details>
    </article>
  )
}

export default DiningFoodCard
