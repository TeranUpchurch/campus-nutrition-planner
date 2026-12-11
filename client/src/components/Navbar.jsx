/**
 * The application's navigation: a labelled side bar on laptops, an icon rail
 * on mid-size screens and a tab bar at the bottom on phones
 * (docs/REDESIGN_PLAN.md, phase A).
 *
 * Links come from the shared navigation module and use react-router NavLinks,
 * so the navbar stays mounted while only the page below it swaps.
 */

import { NavLink } from 'react-router-dom'
import { APP_NAME } from '@/utils/constants'
import { MORE_LINKS, NAV_LINKS, ROUTES, WIDE_SIDEBAR_QUERY } from '@/utils/navigation'
import AppIcon from '@/components/AppIcon'
import ThemeControl from '@/components/ThemeControl'
import useMediaQuery from '@/hooks/useMediaQuery'
import { openQuickActions, shortcutLabel } from '@/utils/quickActions'
import { t } from '@/i18n'
import './Navbar.css'

const linkClass = ({ isActive }) =>
  isActive ? 'navbar__link navbar__link--active' : 'navbar__link'

/** Renders the application title and the main navigation links. */
function Navbar() {
  const wide = useMediaQuery(WIDE_SIDEBAR_QUERY)
  return (
    <aside className="navbar" aria-label="Application navigation">
      <div className="navbar__inner">
        <NavLink
          to={ROUTES.DASHBOARD}
          className="navbar__brand"
          aria-label={`${APP_NAME} home`}
          title={APP_NAME}
        >
          <span className="navbar__brand-mark">
            <AppIcon name="leaf" size={22} />
          </span>
          <span className="navbar__wordmark" aria-hidden="true">
            Campus Nutrition
          </span>
        </NavLink>
        {/* Laptops: the quick actions box (Ctrl+K / ⌘K) has a visible way in. */}
        {wide && (
          <button type="button" className="navbar__search" onClick={openQuickActions}>
            <AppIcon name="search" size={18} />
            <span>Search</span>
            <kbd>{shortcutLabel()}</kbd>
          </button>
        )}
        <nav className="navbar__nav" aria-label="Main">
          {NAV_LINKS.map(({ to, label, shortLabel = label, end, icon }) => (
            // No aria-label: the visible label names the link. CSS shows exactly one
            // of the two spans per breakpoint, so the accessible name always matches
            // the text on screen (WCAG 2.5.3 label in name).
            <NavLink key={to} to={to} end={end} className={linkClass} viewTransition>
              {({ isActive }) => (
                <>
                  {isActive && <span className="navbar__indicator" aria-hidden="true" />}
                  <AppIcon name={icon} size={21} />
                  <span className="navbar__label">{label}</span>
                  <span className="navbar__mobile-label">{shortLabel}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>
        {/* Laptops and tablets only; phones reach these from the pages themselves. */}
        <nav className="navbar__more" aria-label="Secondary">
          <p className="navbar__group" aria-hidden="true">
            {t('nav.more')}
          </p>
          {MORE_LINKS.map(({ to, label, icon }) => (
            <NavLink key={to} to={to} className={linkClass} viewTransition>
              {({ isActive }) => (
                <>
                  {isActive && <span className="navbar__indicator" aria-hidden="true" />}
                  <AppIcon name={icon} size={20} />
                  <span className="navbar__label">{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>
        {wide && (
          <div className="navbar__footer">
            <ThemeControl />
          </div>
        )}
      </div>
    </aside>
  )
}

export default Navbar
