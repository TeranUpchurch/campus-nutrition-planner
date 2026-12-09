import { createContext } from 'react'

/** Device sync state for the page (components/SyncProvider.jsx). */
export const SyncContext = createContext({
  enabled: false,
  syncing: false,
  lastSyncedAt: '',
  problem: '',
  syncNow: () => Promise.resolve(),
})
