import { memo } from 'react'
import DiningFoodCard from '@/components/DiningFoodCard'
import { foodLogLink } from '@/data/foodLog'
import { t } from '@/i18n'

/**
 * The result count, an empty state, and each meal's stations and foods.
 * Memoized: a long menu is the slowest thing on the page to render, so it only
 * re-renders when its inputs change, not on every keystroke in the search box.
 */
function DiningMenuResults({
  menu,
  school,
  date,
  meals,
  summary,
  filtered,
  dietaryLabel,
  onClearFilters,
}) {
  return (
    <>
      <p className="dining__result-count" role="status">
        {t('count.menuItems', { count: summary.itemCount })}
        {dietaryLabel !== 'all' ? ` labeled ${dietaryLabel.toLowerCase()}` : ''}
      </p>
      {meals.length === 0 && (
        <div className="dining__empty">
          <h5>
            {menu.meals.length === 0 ? 'No menu published for this date' : 'No matching foods'}
          </h5>
          <p>
            {menu.meals.length === 0
              ? 'Dining hours may still be listed. Check the official site or select another date.'
              : 'Try another meal period, dietary label, or search.'}
          </p>
          {filtered && (
            <button type="button" className="dining__secondary" onClick={onClearFilters}>
              Clear filters
            </button>
          )}
        </div>
      )}
      {meals.map((meal) => (
        <section key={meal.id} className="dining__meal" aria-labelledby={`dining-meal-${meal.id}`}>
          <div className="dining__meal-heading">
            <h4 id={`dining-meal-${meal.id}`}>{meal.name}</h4>
            <p>{meal.hours}</p>
          </div>
          {meal.message && <p className="dining__muted">{meal.message}</p>}
          {meal.stations.map((station) => (
            // Stations collapse to a name and count so a long menu can be
            // scanned (issue 56, plan task H3). They open when there are only
            // a few, or when a search or label filter is narrowing the list.
            <details key={station.id} className="dining__station" open={summary.stationsOpen}>
              <summary className="dining__station-heading">
                <h5>{station.name}</h5>
                <span className="dining__station-count">
                  {t('count.stationItems', { count: station.items.length })}
                  {station.price ? ` · ${station.price}` : ''}
                </span>
              </summary>
              {station.note && <p className="dining__muted">{station.note}</p>}
              <div className="dining__foods">
                {station.items.map((item, index) => (
                  <DiningFoodCard
                    key={`${item.id}-${index}`}
                    item={item}
                    location={{
                      schoolId: school.id,
                      date,
                      mealId: meal.id,
                      stationId: station.id,
                    }}
                    logTo={foodLogLink({ item, menu, meal, station })}
                  />
                ))}
              </div>
            </details>
          ))}
        </section>
      ))}
    </>
  )
}

export default memo(DiningMenuResults)
