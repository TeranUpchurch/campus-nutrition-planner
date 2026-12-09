import { useEffect, useState } from 'react'

// After this long the server is probably waking from sleep (AGENT_NOTES issue 6).
const WAKING_AFTER_MS = 4000

/** Shown while the first account check runs; explains a slow cold start. */
export default function StartupScreen() {
  const [waking, setWaking] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setWaking(true), WAKING_AFTER_MS)
    return () => clearTimeout(timer)
  }, [])
  return (
    <main className="auth-loading" role="status">
      <div className="auth-loading__content">
        <p>Opening your planner…</p>
        {waking && (
          <p className="auth-loading__wake">
            Waking up the server. The first visit after a quiet period can take up to a minute.
          </p>
        )}
      </div>
    </main>
  )
}
