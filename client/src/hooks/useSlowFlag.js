import { useEffect, useState } from 'react'

/** How long a request may run before the screen says it is slow (issue 75). */
const SLOW_REQUEST_MS = 5000

/**
 * True once `active` has stayed true for `delayMs`; false again as soon as it
 * stops. Used to turn a silent wait into "This is taking longer than usual".
 */
export function useSlowFlag(active, delayMs = SLOW_REQUEST_MS) {
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    if (!active) return undefined
    const timer = setTimeout(() => setSlow(true), delayMs)
    return () => {
      clearTimeout(timer)
      setSlow(false)
    }
  }, [active, delayMs])
  return active && slow
}
