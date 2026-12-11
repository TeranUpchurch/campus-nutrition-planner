import { useEffect, useRef, useState } from 'react'

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/**
 * A number that glides to its new value (like the rings in Apple Fitness)
 * instead of jumping. Starts from 0 on first show, then from the last value.
 * Under prefers-reduced-motion, or for non-numbers, it returns the value as is.
 * Screen readers should be given the real value separately: this is for show.
 */
export default function useCountUp(value, duration = 700) {
  const [shown, setShown] = useState(() => (Number.isFinite(value) && !reducedMotion() ? 0 : value))
  const from = useRef(shown)

  const instant = !Number.isFinite(value) || reducedMotion()

  useEffect(() => {
    if (instant) {
      from.current = value
      return undefined
    }
    const start = Number.isFinite(from.current) ? from.current : 0
    if (start === value) return undefined
    let frame = 0
    const began = performance.now()
    const step = (now) => {
      const t = Math.min(1, (now - began) / duration)
      // easeOutCubic: quick at first, settling gently.
      const eased = 1 - (1 - t) ** 3
      const next = start + (value - start) * eased
      from.current = next
      setShown(t === 1 ? value : next)
      if (t < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [value, duration, instant])

  return instant ? value : shown
}
