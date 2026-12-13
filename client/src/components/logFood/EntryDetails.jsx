import { formatDiningDate } from '@/data/dining'
import { EXTRA_NUTRIENTS, MAIN_NUTRIENTS, formatAmount } from '@shared/foodLog'
import { formatNumber } from '@shared/locale'

function EntryDetails({ entry }) {
  return (
    <details className="log-food__entry-details">
      <summary>
        Food details<span className="dining__sr-only"> for {entry.name}</span>
      </summary>
      {entry.common ? (
        <p>
          <a href={`https://fdc.nal.usda.gov/food-details/${entry.common.fdcId}/nutrients`}>
            View USDA FoodData Central entry
          </a>
        </p>
      ) : (
        <p>{entry.ingredients || 'Ingredients not entered or published.'}</p>
      )}
      {entry.dining && (
        <>
          <p>
            {entry.dining.schoolName} · {entry.dining.cafeName} · {entry.dining.mealPeriod} ·{' '}
            {entry.dining.station}
          </p>
          <p>Menu: {formatDiningDate(entry.dining.menuDate)}</p>
          {entry.dining.labels?.length > 0 && (
            <p>Published labels: {entry.dining.labels.join(', ')}</p>
          )}
        </>
      )}
      <dl>
        {Object.entries(entry.nutrients).map(([id, value]) => {
          const meta = [...MAIN_NUTRIENTS, ...EXTRA_NUTRIENTS].find((item) => item.id === id)
          return (
            <div key={id}>
              <dt>{meta.label}</dt>
              <dd>
                {formatAmount(value * entry.servings)} {meta.unit}
              </dd>
            </div>
          )
        })}
      </dl>
      {entry.dining?.publishedNutrition?.length > 0 && (
        <details>
          <summary>Original published nutrition</summary>
          <dl>
            {entry.dining.publishedNutrition.map((row) => (
              <div key={row.id}>
                <dt>{row.label}</dt>
                <dd>
                  {row.value} {row.unit}
                </dd>
              </div>
            ))}
          </dl>
        </details>
      )}
      <p className="log-food__hint">
        Logged amounts scale to{' '}
        {entry.servings === 1
          ? `${formatNumber(entry.servings)} serving`
          : `${formatNumber(entry.servings)} servings`}
        . Unlisted amounts are excluded from totals.
      </p>
    </details>
  )
}

export default EntryDetails
