import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import DiningFoodCard from '@/components/DiningFoodCard'
import { useFoodLog } from '@/hooks/useFoodLog'
import { useProfile } from '@/hooks/useProfile'
import { diningPicks, mealsLeftFrom } from '@/data/diningPicks'
import { entriesForDate, foodLogLink, mealForPeriod, summarizeFoodLog } from '@shared/foodLog'
import { getNutrientGoals } from '@shared/nutrients'
import { isProfileComplete } from '@shared/profile'
import { personalizedGoals } from '@shared/requirements'
import { campusMinute, filtersByLabel } from '@shared/planningEligibility'
import { formatNumber } from '@shared/locale'
import { ROUTES } from '@/utils/navigation'

/**
 * "What here fits my goals?" answered above the full menu: up to three foods
 * with the most protein for the calories this meal has left, each loggable in
 * one tap. Food already logged to this meal is left out of the sum, so logging
 * a pick does not reshuffle the list under the student's finger.
 */
function DiningPicks({ menu, meal, school, onLog }) {
  const { entries } = useFoodLog()
  const { profile } = useProfile()
  const personal = isProfileComplete(profile)
  // The note below promises label filtering only when eligibleFood really does it.
  const restricted = filtersByLabel(profile)
  const { budget, picks } = useMemo(() => {
    const logMeal = mealForPeriod(meal.name, campusMinute(new Date(), menu.timezone))
    const otherMeals = entriesForDate(entries, menu.date).filter((entry) => entry.meal !== logMeal)
    const eaten = summarizeFoodLog(otherMeals).totals.calories ?? 0
    const goal = getNutrientGoals(personal ? profile : null, personalizedGoals).calories
    return diningPicks(meal, {
      caloriesLeft: goal - eaten,
      mealsLeft: mealsLeftFrom(meal.name),
      profile,
    })
  }, [entries, menu, meal, profile, personal])

  if (!picks.length) return null
  return (
    <section className="dining-picks" aria-labelledby="dining-picks-heading">
      <h5 id="dining-picks-heading">Picks for your targets</h5>
      <p className="dining-picks__note">
        {`The most protein for the calories, up to about ${formatNumber(budget)} kcal for ${meal.name.toLowerCase()}.`}
        {restricted &&
          ' Only foods labeled to fit your diet and allergies; labels can be incomplete.'}
        {!personal && (
          <>
            {' Using general targets. '}
            <Link to={ROUTES.PROFILE}>Personalize them</Link>
          </>
        )}
      </p>
      <div className="dining__foods">
        {picks.map(({ item, station }) => (
          <DiningFoodCard
            key={`${station.id}-${item.id}`}
            item={item}
            location={{
              schoolId: school.id,
              date: menu.date,
              mealId: meal.id,
              stationId: station.id,
            }}
            logTo={foodLogLink({ item, menu, meal, station })}
            onLog={() => onLog({ item, menu, meal, station })}
          />
        ))}
      </div>
    </section>
  )
}

export default DiningPicks
