/** Window event that opens the quick actions box (components/CommandPalette.jsx). */
export const QUICK_ACTIONS_EVENT = 'cnp:quick-actions'

export function openQuickActions() {
  window.dispatchEvent(new Event(QUICK_ACTIONS_EVENT))
}

/** "⌘K" on Apple devices, "Ctrl K" elsewhere. */
export function shortcutLabel() {
  const platform = navigator.userAgentData?.platform || navigator.platform || ''
  return /mac|iphone|ipad/i.test(platform) ? '⌘K' : 'Ctrl K'
}
