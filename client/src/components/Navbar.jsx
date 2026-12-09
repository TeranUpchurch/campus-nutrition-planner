/**
 * Compact desktop sidebar and mobile bottom navigation for the application.
 *
 * Links come from the shared NAV_LINKS module and use react-router NavLinks,
 * so the navbar stays mounted while only the page below it swaps.
 */

import { NavLink } from 'react-router-dom'
import { APP_NAME } from '@/utils/constants'
import { NAV_LINKS } from '@/utils/navigation'
import AppIcon from '@/components/AppIcon'
import './Navbar.css'

/** Renders the application title and the main navigation links. */
function Navbar() {
  return (
    <aside className="navbar" aria-label="Application navigation">
      <div className="navbar__inner">
        <NavLink to="/" className="navbar__brand" aria-label={`${APP_NAME} home`} title={APP_NAME}>
          <AppIcon name="leaf" size={30} />
        </NavLink>
        <nav className="navbar__nav" aria-label="Main">
          {NAV_LINKS.map(({ to, label, shortLabel = label, end, icon }) => (
            // No aria-label: the visible label names the link. CSS shows exactly one
            // of the two spans per breakpoint, so the accessible name always matches
            // the text on screen (WCAG 2.5.3 label in name).
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                isActive ? 'navbar__link navbar__link--active' : 'navbar__link'
              }
            >
              <AppIcon name={icon} size={21} />
              <span className="navbar__label">{label}</span>
              <span className="navbar__mobile-label">{shortLabel}</span>
            </NavLink>
          ))}
        </nav>
        <span className="navbar__caption" aria-hidden="true">
          CNP
        </span>
      </div>
    </aside>
  )
}

export default Navbar
