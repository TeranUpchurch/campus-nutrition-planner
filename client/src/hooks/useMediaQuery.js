import { useCallback, useSyncExternalStore } from 'react'

/**
 * Whether a CSS media query matches, kept up to date as the window changes.
 * Used where a control must exist exactly once in the page (one labelled
 * element for tests and screen readers) but sits in a different place per
 * layout, such as the theme switch (docs/REDESIGN_PLAN.md, phase A).
 */
export default function useMediaQuery(query) {
  const subscribe = useCallback(
    (onChange) => {
      if (typeof window === 'undefined' || !window.matchMedia) return () => {}
      const list = window.matchMedia(query)
      list.addEventListener('change', onChange)
      return () => list.removeEventListener('change', onChange)
    },
    [query],
  )
  const getSnapshot = () =>
    typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(query).matches : false
  return useSyncExternalStore(subscribe, getSnapshot, () => false)
}
