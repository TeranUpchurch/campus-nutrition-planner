import { t } from '../i18n/index.js'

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
  // The nutrition report (plan task M6); linked from the Dashboard, not the menu.
  TRENDS: '/trends',
  WEIGHT: '/weight',
  // About and Help (plan tasks Q8, Q15), linked from the footer.
  ABOUT: '/about',
  HELP: '/help',
  // Privacy (plan task Q8), linked from the footer and sign-up.
  PRIVACY: '/privacy',
  LOGIN: '/login',
  SIGNUP: '/signup',
}

/**
 * The real route for a mistyped-case path such as `/PROFILE` or `/Log/`, or
 * null when there is none (AGENT_NOTES issue 85, plan task Q12).
 */
export function canonicalRoute(pathname) {
  const lower = pathname.toLowerCase().replace(/\/+$/, '') || '/'
  const route = Object.values(ROUTES).find((path) => path === lower)
  return route && route !== pathname ? route : null
}

// `shortLabel` is shown in the phone bottom bar, where six full labels do not fit
// at a readable 12px (AGENT_NOTES issues 21, 43).
export const NAV_LINKS = [
  // `end` keeps Dashboard highlighted only on exact `/`, not every page.
  {
    to: ROUTES.DASHBOARD,
    label: t('nav.dashboard'),
    shortLabel: t('nav.dashboard.short'),
    icon: 'dashboard',
    end: true,
  },
  // The daily loop first: what's on, log it, then plan (docs/UX_PLAN.md, U1).
  // Five tabs, the most a phone tab bar should hold; Schedule is linked from
  // Plan, Profile and the header's calendar button instead.
  { to: ROUTES.DINING, label: t('nav.dining'), shortLabel: t('nav.dining.short'), icon: 'dining' },
  { to: ROUTES.LOG, label: t('nav.log'), shortLabel: t('nav.log.short'), icon: 'log' },
  {
    to: ROUTES.MEAL_PLAN,
    label: t('nav.mealPlan'),
    shortLabel: t('nav.mealPlan.short'),
    icon: 'apple',
  },
  { to: ROUTES.PROFILE, label: t('nav.profile'), icon: 'profile' },
]

// Pages that are not tabs but deserve a place in the laptop side bar
// (docs/REDESIGN_PLAN.md, phase A). Phones reach them from Home, Plan and
// Profile, and the header's calendar button.
export const MORE_LINKS = [
  { to: ROUTES.SCHEDULE, label: t('nav.schedule'), icon: 'schedule' },
  { to: ROUTES.TRENDS, label: t('page.trends.title'), icon: 'trends' },
  { to: ROUTES.WEIGHT, label: t('nav.weight'), icon: 'weight' },
]

/** The width from which the side bar shows labels (keep in step with Navbar.css). */
export const WIDE_SIDEBAR_QUERY = '(min-width: 1101px)'
