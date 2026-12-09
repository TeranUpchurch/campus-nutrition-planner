import { DINING_SCHOOLS, diningSchool } from '../../../shared/diningSchools.js'

export { DINING_SCHOOLS }
export const SCHOOL_STORAGE_KEY = 'cnp.school.v1'
export const CAMPUS_TIMEZONE = 'America/Los_Angeles'
export const DIETARY_LABELS = ['Vegetarian', 'Vegan', 'Halal']

export function resolveDiningSchool(value) {
  const query = value.toLowerCase().replace(/[,-]/g, ' ').trim().replace(/\s+/g, ' ')
  return (
    DINING_SCHOOLS.find((school) =>
      [school.name.toLowerCase(), school.id.replaceAll('-', ' '), ...school.aliases].includes(
        query,
      ),
    ) ?? null
  )
}

export function selectedDiningSchool() {
  try {
    return diningSchool(localStorage.getItem(SCHOOL_STORAGE_KEY)) ?? DINING_SCHOOLS[0]
  } catch {
    return DINING_SCHOOLS[0]
  }
}

export function campusToday(now = new Date(), timezone = selectedDiningSchool().timezone) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now)
  const get = (type) => parts.find((part) => part.type === type).value
  return `${get('year')}-${get('month')}-${get('day')}`
}

export function formatDiningDate(date) {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: CAMPUS_TIMEZONE,
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  }).format(new Date(`${date}T12:00:00Z`))
}

export function filterDiningMeals(meals, { mealId = 'all', search = '', dietaryLabel = 'all' }) {
  const query = search.trim().toLowerCase()
  return meals
    .filter((meal) => mealId === 'all' || meal.id === mealId)
    .map((meal) => ({
      ...meal,
      stations: meal.stations
        .map((station) => ({
          ...station,
          items: station.items.filter((item) => {
            const matchesSearch = [
              item.name,
              item.description,
              item.ingredients,
              item.subStation,
              station.name,
            ].some((value) => value.toLowerCase().includes(query))
            return matchesSearch && (dietaryLabel === 'all' || item.labels.includes(dietaryLabel))
          }),
        }))
        .filter((station) => station.items.length > 0),
    }))
    .filter((meal) => meal.stations.length > 0)
}
