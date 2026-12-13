import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import AppIcon from '@/components/AppIcon'
import { NAV_LINKS, ROUTES } from '@/utils/navigation'
import './NotFound.css'

/**
 * Shown for any address the app does not know. Netlify serves the app for every
 * path with HTTP 200, so the page asks search engines not to index it, which
 * stops mistyped links from showing up as copies of the app (AGENT_NOTES issue 67).
 * The header above it already reads "Page not found".
 */
function NotFound() {
  useEffect(() => {
    const meta = document.createElement('meta')
    meta.name = 'robots'
    meta.content = 'noindex'
    document.head.append(meta)
    return () => meta.remove()
  }, [])
  return (
    <main className="not-found" aria-labelledby="not-found-title">
      <h2 id="not-found-title" className="not-found__title">
        {'There is no page at this address'}
      </h2>
      <p className="not-found__message">
        {'The link may be mistyped or out of date.'}{' '}
        <Link to={ROUTES.DASHBOARD}>{'Go to Today'}</Link> {'or choose a page from the navigation.'}
      </p>
      {/* The main pages as large targets, so a dead link is one tap from
          somewhere useful (docs/REDESIGN_PLAN.md, phase H). */}
      <nav className="not-found__places" aria-label={'Quick links'}>
        {NAV_LINKS.map((link) => (
          <Link key={link.to} to={link.to}>
            <AppIcon name={link.icon} size={20} />
            {link.label}
          </Link>
        ))}
      </nav>
    </main>
  )
}

export default NotFound
