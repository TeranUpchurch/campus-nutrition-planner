import './PlaceholderPage.css'

/**
 * Blank placeholder screen for routes that do not have real content yet.
 *
 * Keeps the navbar on top and the API status footer on the bottom (both live
 * in App.jsx), so only this middle section swaps out per route. Each future
 * screen replaces one <Route element> in App.jsx with its real component —
 * nothing else changes.
 */
function PlaceholderPage({ title, message = 'This screen is coming soon.' }) {
  return (
    <main className="placeholder-page" aria-labelledby="page-title">
      <h2 className="placeholder-page__title">{title}</h2>
      <p className="placeholder-page__message">{message}</p>
    </main>
  )
}

export default PlaceholderPage
