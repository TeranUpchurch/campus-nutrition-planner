import { memo, useState } from 'react'
import { Link } from 'react-router-dom'
import DiningFoodCard from '@/components/DiningFoodCard'
import { ROUTES } from '@/utils/navigation'
import { closedPeriod } from '@shared/closedPeriod'
import { foodLogLink } from '@shared/foodLog'
import { formatNumber } from '@shared/locale'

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
  onLog,
}) {
  const published = menu.meals.length > 0
  const closed = published ? null : closedPeriod(menu)
  return (
    <>
      <p className="dining__result-count" role="status" hidden={!published}>
        {summary.itemCount === 1
          ? `${formatNumber(summary.itemCount)} menu item`
          : `${formatNumber(summary.itemCount)} menu items`}
        {dietaryLabel !== 'all' ? ` labeled ${dietaryLabel.toLowerCase()}` : ''}
      </p>
      {meals.length === 0 && (
        <div className="dining__empty">
          <h5>
            {published
              ? 'No matching foods'
              : closed
                ? `Closed ${closed}`
                : 'No menu published for this date'}
          </h5>
          <p>
            {published
              ? 'Try another meal period, dietary label, or search.'
              : closed
                ? 'Listed in the dining hall’s own hours. You can still log what you eat.'
                : 'The hall may be closed, for example during a break. Check the official site or another date. You can still log what you eat.'}
          </p>
          {!published && (
            <Link className="dining__link-button" to={`${ROUTES.LOG}?source=common`}>
              Log food
            </Link>
          )}
          {published && filtered && (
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
            <DiningStation
              key={station.id}
              station={station}
              open={summary.stationsOpen}
              menu={menu}
              meal={meal}
              school={school}
              date={date}
              onLog={onLog}
            />
          ))}
        </section>
      ))}
    </>
  )
}

/**
 * One station. Stations collapse to a name and count so a long menu can be
 * scanned (issue 56); they open when there are only a few, or when
 * a search or label filter is narrowing the list.
 *
 * A closed station's food cards are not built until it is opened: a big hall's
 * day has 700+ foods, and building every card inside closed stations made "All
 * meals" take seconds on a phone. Pressing the heading builds them before the
 * click opens it, so the station opens with its foods; they then stay built.
 */
function DiningStation({ station, open, menu, meal, school, date, onLog }) {
  const [built, setBuilt] = useState(open)
  const build = () => setBuilt(true)
  return (
    <details
      className="dining__station"
      open={open}
      onToggle={(event) => event.currentTarget.open && build()}
    >
      <summary
        className="dining__station-heading"
        onPointerDown={build}
        onKeyDown={(event) => (event.key === 'Enter' || event.key === ' ') && build()}
      >
        <h5>{station.name}</h5>
        <span className="dining__station-count">
          {station.items.length === 1
            ? `${formatNumber(station.items.length)} item`
            : `${formatNumber(station.items.length)} items`}
          {station.price ? ` · ${station.price}` : ''}
        </span>
      </summary>
      {station.note && <p className="dining__muted">{station.note}</p>}
      {(built || open) && (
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
              onLog={() => onLog({ item, menu, meal, station })}
            />
          ))}
        </div>
      )}
    </details>
  )
}

export default memo(DiningMenuResults)
