import { useSyncExternalStore } from 'react'
import AppIcon from '@/components/AppIcon'
import { getThemePreference, setThemePreference, subscribeToTheme } from '@/data/theme'
import './ThemeControl.css'

export default function ThemeControl() {
  const preference = useSyncExternalStore(subscribeToTheme, getThemePreference)
  return (
    <label className="theme-control" title="Color theme">
      <AppIcon
        name={preference === 'system' ? 'monitor' : preference === 'dark' ? 'moon' : 'sun'}
        size={18}
      />
      <select
        aria-label="Color theme"
        value={preference}
        onChange={(event) => setThemePreference(event.target.value)}
      >
        <option value="system">System</option>
        <option value="light">Light</option>
        <option value="dark">Dark</option>
      </select>
    </label>
  )
}
