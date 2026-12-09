import { Component } from 'react'
import { ROUTES } from '@/utils/navigation'
import './ErrorBoundary.css'

/**
 * Catches render errors so one broken screen never blanks the whole app
 * (AGENT_NOTES issue 74).
 *
 * - `variant="app"` wraps everything in main.jsx: last line of defence, offers a reload.
 * - `variant="page"` wraps the routed page in App.jsx: navigation stays usable.
 *   Pass `resetKey={pathname}` so moving to another page clears the error
 *   (without remounting healthy pages, unlike a React `key`).
 *
 * Error boundaries must be class components (React has no hook for this).
 */
export default class ErrorBoundary extends Component {
  state = { error: null }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidUpdate(previousProps) {
    if (this.state.error && previousProps.resetKey !== this.props.resetKey) {
      this.setState({ error: null })
    }
  }

  componentDidCatch(error, info) {
    // Details go to the console only; the screen shows plain language.
    console.error('Screen crashed:', error, info?.componentStack)
  }

  render() {
    if (!this.state.error) return this.props.children
    const fullPage = this.props.variant === 'app'
    return (
      <section
        className={`error-boundary${fullPage ? ' error-boundary--app' : ''}`}
        role="alert"
        aria-labelledby="error-boundary-title"
      >
        <h2 id="error-boundary-title">Something went wrong on this screen</h2>
        <p>
          Your saved profile, schedule and food log are kept in this browser and were not changed.
          Try again, or go back to the dashboard.
        </p>
        <div className="error-boundary__actions">
          <button
            type="button"
            className="error-boundary__primary"
            onClick={() => window.location.reload()}
          >
            Reload the page
          </button>
          {fullPage ? (
            <a className="error-boundary__secondary" href={ROUTES.DASHBOARD}>
              Go to dashboard
            </a>
          ) : (
            <button
              type="button"
              className="error-boundary__secondary"
              onClick={() => this.setState({ error: null })}
            >
              Try again
            </button>
          )}
        </div>
      </section>
    )
  }
}
