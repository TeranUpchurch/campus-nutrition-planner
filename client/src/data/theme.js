export const THEME_STORAGE_KEY = 'cnp.theme.v1'

const systemTheme = window.matchMedia('(prefers-color-scheme: dark)')
const listeners = new Set()

function readPreference() {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY)
    return saved === 'light' || saved === 'dark' ? saved : 'system'
  } catch {
    return 'system'
  }
}

let preference = readPreference()

function applyTheme() {
  const theme = preference === 'system' ? (systemTheme.matches ? 'dark' : 'light') : preference
  document.documentElement.dataset.theme = theme
  document.documentElement.style.colorScheme = theme
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', theme === 'dark' ? '#141b18' : '#efeee9')
}

function notify() {
  applyTheme()
  listeners.forEach((listener) => listener())
}

function handleStorage(event) {
  if (event.key !== THEME_STORAGE_KEY && event.key !== null) return
  preference = readPreference()
  notify()
}

export function getThemePreference() {
  return preference
}

export function setThemePreference(value) {
  if (!['light', 'dark', 'system'].includes(value)) return
  preference = value
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, value)
  } catch {
    // Keep the control working for this visit when browser storage is unavailable.
  }
  notify()
}

export function subscribeToTheme(listener) {
  if (listeners.size === 0) {
    systemTheme.addEventListener('change', notify)
    window.addEventListener('storage', handleStorage)
    applyTheme()
  }
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) {
      systemTheme.removeEventListener('change', notify)
      window.removeEventListener('storage', handleStorage)
    }
  }
}
