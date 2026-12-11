/**
 * Application shell.
 *
 * Holds the navigation, page header, and footer while react-router swaps the page.
 * Navbar and ApiStatus stay mounted across route changes; adding a real screen
 * later means swapping one placeholder <Route element> below.
 *
 * The <BrowserRouter> lives in main.jsx (not here) so App can use router hooks
 * and can be rendered inside a test router without nesting routers.
 */

import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Suspense, lazy, useEffect, useRef } from 'react'
import ApiStatus from '@/components/ApiStatus'
import Navbar from '@/components/Navbar'
import PageHeader from '@/components/PageHeader'
import FoodLogProvider from '@/components/FoodLogProvider'
import SyncProvider from '@/components/SyncProvider'
import GuestImportCard from '@/components/GuestImportCard'
import ToastProvider from '@/components/ToastProvider'
import CommandPalette from '@/components/CommandPalette'
import WelcomeToast from '@/components/WelcomeToast'
import ErrorBoundary from '@/components/ErrorBoundary'
import OfflineNotice from '@/components/OfflineNotice'
import AccountBanner from '@/components/AccountBanner'
import StartupScreen from '@/components/StartupScreen'
import StorageSpaceNotice from '@/components/StorageSpaceNotice'
import useAuth from '@/hooks/useAuth'
import { ROUTES, canonicalRoute } from '@/utils/navigation'
import './App.css'
import './styles/page-theme.css'
// Last: minimum tap-target sizes override page styles.
import './styles/tap-targets.css'
import './styles/contrast.css'
import './styles/print.css'
import { loadWithRetry, reloadForNewBuild } from '@/utils/staleBuild'

/**
 * Resets scroll to the top whenever the route changes.
 *
 * Without this, navigating away from a scrolled-down Dashboard leaves the new
 * (shorter) page stuck at the old scroll position.
 */
function ScrollToTop() {
  const { pathname } = useLocation()
  const previousPath = useRef(pathname)

  useEffect(() => {
    // `instant`: the page sets `scroll-behavior: smooth` for in-page links, and a
    // plain scrollTo would inherit it, so every page change used to glide up from
    // the old position instead of simply opening at the top.
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
    // After in-app navigation, move focus to the new page heading so screen readers
    // announce it (issue 41). Not on first load: the browser handles that itself.
    if (previousPath.current === pathname) return
    previousPath.current = pathname
    document.getElementById('page-title')?.focus({ preventScroll: true })
  }, [pathname])

  return null
}

// Each page is its own download (plan: smaller first load). The rest are
// fetched in the background once the first page has shown, so moving between
// pages stays instant. A failed download (for example just after a deploy)
// reloads once to pick up the new build (utils/staleBuild.js); if it still fails,
// the page's ErrorBoundary offers a reload. Prefetch failures stay quiet.
const PAGES = {
  mealPlan: () => import('@/pages/MealPlan'),
  dashboard: () => import('@/pages/Dashboard'),
  dining: () => import('@/pages/CampusDining'),
  log: () => import('@/pages/LogFood'),
  schedule: () => import('@/pages/Schedule'),
  profile: () => import('@/pages/Profile'),
  trends: () => import('@/pages/Trends'),
  weight: () => import('@/pages/Weight'),
  about: () => import('@/pages/About'),
  help: () => import('@/pages/Help'),
  privacy: () => import('@/pages/Privacy'),
  notFound: () => import('@/pages/NotFound'),
  auth: () => import('@/pages/Auth'),
}
/** A page component that loads on first use. */
const lazyPage = (load) =>
  lazy(() => loadWithRetry(load).catch((error) => reloadForNewBuild(error)))
const MealPlanLayout = lazyPage(() =>
  PAGES.mealPlan().then((module) => ({ default: module.MealPlanLayout })),
)
const MealPlan = lazyPage(PAGES.mealPlan)
const Dashboard = lazyPage(PAGES.dashboard)
const CampusDining = lazyPage(PAGES.dining)
const LogFood = lazyPage(PAGES.log)
const Schedule = lazyPage(PAGES.schedule)
const Profile = lazyPage(PAGES.profile)
const Trends = lazyPage(PAGES.trends)
const Weight = lazyPage(PAGES.weight)
const About = lazyPage(PAGES.about)
const Help = lazyPage(PAGES.help)
const Privacy = lazyPage(PAGES.privacy)
const NotFound = lazyPage(PAGES.notFound)
const Auth = lazyPage(PAGES.auth)

function usePrefetchPages() {
  useEffect(() => {
    const prefetch = () => {
      for (const load of Object.values(PAGES)) load().catch(() => {})
    }
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(prefetch, { timeout: 4000 })
      return () => window.cancelIdleCallback(id)
    }
    const timer = window.setTimeout(prefetch, 2000)
    return () => window.clearTimeout(timer)
  }, [])
}

/** Shown for the moment a page's code is downloading. */
function PageLoading() {
  return (
    <div className="page-loading" role="status">
      <span className="page-loading__text">Loading…</span>
    </div>
  )
}

/** Renders the navbar, the current route, and the footer. */
function App() {
  const { user, loading } = useAuth()
  const { pathname, search, hash } = useLocation()
  const accountPath = pathname.replace(/\/+$/, '')
  // `/PROFILE` or `/log/` go to the real address first. The router already matches
  // case-insensitively, but the header title and nav highlight compare exact
  // paths, so `/PROFILE` used to show Profile under "Page not found" (issue 85).
  usePrefetchPages()
  const canonical = canonicalRoute(pathname)
  if (canonical) return <Navigate to={canonical + search + hash} replace />
  if (loading) return <StartupScreen />
  if (accountPath === ROUTES.LOGIN || accountPath === ROUTES.SIGNUP) {
    return (
      <>
        <ScrollToTop />
        <Suspense fallback={<PageLoading />}>
          <Auth key={accountPath} mode={accountPath === ROUTES.SIGNUP ? 'signup' : 'login'} />
        </Suspense>
      </>
    )
  }
  return (
    <SyncProvider key={user?.id || 'guest'}>
      <FoodLogProvider key={user?.id || 'guest'}>
        <ToastProvider>
          <WelcomeToast />
          <StorageSpaceNotice />
          <CommandPalette />
          <div className="app">
            <a className="skip-link" href="#main-content">
              Skip to content
            </a>
            <ScrollToTop />
            <Navbar />
            <div className="app__workspace">
              <PageHeader />
              <OfflineNotice />
              <AccountBanner />
              <GuestImportCard />
              <div id="main-content" tabIndex={-1}>
                {/* A crash in one page keeps the navigation usable; changing page resets it. */}
                <ErrorBoundary resetKey={accountPath} variant="page">
                  <Suspense fallback={<PageLoading />}>
                    <Routes>
                      <Route element={<MealPlanLayout />}>
                        <Route path={ROUTES.DASHBOARD} element={<Dashboard />} />
                        <Route path={ROUTES.MEAL_PLAN} element={<MealPlan />} />
                      </Route>
                      <Route path={ROUTES.DINING} element={<CampusDining />} />
                      <Route path={ROUTES.LOG} element={<LogFood />} />
                      <Route path={ROUTES.SCHEDULE} element={<Schedule />} />
                      <Route path={ROUTES.PROFILE} element={<Profile />} />
                      <Route path={ROUTES.TRENDS} element={<Trends />} />
                      <Route path={ROUTES.WEIGHT} element={<Weight />} />
                      <Route path={ROUTES.ABOUT} element={<About />} />
                      <Route path={ROUTES.HELP} element={<Help />} />
                      <Route path={ROUTES.PRIVACY} element={<Privacy />} />
                      <Route path="*" element={<NotFound />} />
                    </Routes>
                  </Suspense>
                </ErrorBoundary>
              </div>
              <footer className="app__footer">
                <div className="app__footer-inner">
                  <span>Campus Nutrition Planner</span>
                  <nav className="app__footer-links" aria-label="About this site">
                    <Link to={ROUTES.HELP}>Help</Link>
                    <Link to={ROUTES.ABOUT}>About and credits</Link>
                    <Link to={ROUTES.PRIVACY}>Privacy</Link>
                  </nav>
                  <ApiStatus />
                </div>
              </footer>
            </div>
          </div>
        </ToastProvider>
      </FoodLogProvider>
    </SyncProvider>
  )
}

export default App
