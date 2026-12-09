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

import { Route, Routes, useLocation } from 'react-router-dom'
import { useEffect } from 'react'
import ApiStatus from '@/components/ApiStatus'
import Navbar from '@/components/Navbar'
import PageHeader from '@/components/PageHeader'
import FoodLogProvider from '@/components/FoodLogProvider'
import Dashboard from '@/pages/Dashboard'
import MealPlan, { MealPlanLayout } from '@/pages/MealPlan'
import CampusDining from '@/pages/CampusDining'
import LogFood from '@/pages/LogFood'
import PlaceholderPage from '@/pages/PlaceholderPage'
import Profile from '@/pages/Profile'
import Schedule from '@/pages/Schedule'
import Auth from '@/pages/Auth'
import useAuth from '@/hooks/useAuth'
import { ROUTES } from '@/utils/navigation'
import './App.css'
import './styles/page-theme.css'

/**
 * Resets scroll to the top whenever the route changes.
 *
 * Without this, navigating away from a scrolled-down Dashboard leaves the new
 * (shorter) page stuck at the old scroll position.
 */
function ScrollToTop() {
  const { pathname } = useLocation()

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return null
}

/** Renders the navbar, the current route, and the footer. */
function App() {
  const { user, loading } = useAuth()
  const { pathname } = useLocation()
  const accountPath = pathname.replace(/\/+$/, '')
  if (loading)
    return (
      <main className="auth-loading" role="status">
        Opening your planner…
      </main>
    )
  if (accountPath === ROUTES.LOGIN || accountPath === ROUTES.SIGNUP) {
    return (
      <>
        <ScrollToTop />
        <Auth key={accountPath} mode={accountPath === ROUTES.SIGNUP ? 'signup' : 'login'} />
      </>
    )
  }
  return (
    <FoodLogProvider key={user?.id || 'guest'}>
      <div className="app">
        <a className="app__skip-link" href="#main-content">
          Skip to content
        </a>
        <ScrollToTop />
        <Navbar />
        <div className="app__workspace">
          <PageHeader />
          <div id="main-content" tabIndex={-1}>
            <Routes>
              <Route element={<MealPlanLayout />}>
                <Route path={ROUTES.DASHBOARD} element={<Dashboard />} />
                <Route path={ROUTES.MEAL_PLAN} element={<MealPlan />} />
              </Route>
              <Route path={ROUTES.DINING} element={<CampusDining />} />
              <Route path={ROUTES.LOG} element={<LogFood />} />
              <Route path={ROUTES.SCHEDULE} element={<Schedule />} />
              <Route path={ROUTES.PROFILE} element={<Profile />} />
              <Route path="*" element={<PlaceholderPage title="Not Found" />} />
            </Routes>
          </div>
          <footer className="app__footer">
            <div className="app__footer-inner">
              <span>Campus Nutrition Planner</span>
              <ApiStatus />
            </div>
          </footer>
        </div>
      </div>
    </FoodLogProvider>
  )
}

export default App
