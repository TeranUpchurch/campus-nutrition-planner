/**
 * Shared navigation destinations.
 *
 * Single source of truth for paths, sidebar navigation, and the router in App.jsx.
 * Adding a new screen means adding one entry to ROUTES (plus its <Route> in
 * App.jsx and, if it belongs in the navbar, one entry in NAV_LINKS) — Navbar
 * and MealCard themselves never change.
 */

/** Every client route in one place, so paths are never retyped. */
export const ROUTES = {
  DASHBOARD: '/',
  MEAL_PLAN: '/meal-plan',
  DINING: '/dining',
  LOG: '/log',
  SCHEDULE: '/schedule',
  PROFILE: '/profile',
  LOGIN: '/login',
  SIGNUP: '/signup',
}

export const NAV_LINKS = [
  // `end` keeps Dashboard highlighted only on exact `/`, not every page.
  { to: ROUTES.DASHBOARD, label: 'Dashboard', icon: 'dashboard', end: true },
  { to: ROUTES.MEAL_PLAN, label: 'Meal Plan', icon: 'apple' },
  { to: ROUTES.DINING, label: 'Campus Dining', icon: 'dining' },
  { to: ROUTES.LOG, label: 'Log Food', icon: 'log' },
  { to: ROUTES.SCHEDULE, label: 'Schedule', icon: 'schedule' },
  { to: ROUTES.PROFILE, label: 'Profile', icon: 'profile' },
]
