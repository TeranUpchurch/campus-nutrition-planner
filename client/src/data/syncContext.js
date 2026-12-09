import { createContext } from 'react'

/** Device sync state for the page (components/SyncProvider.jsx). */
export const SyncContext = createContext({
  enabled: false,
  syncing: false,
  lastSyncedAt: '',
  problem: '',
  guestCount: 0,
  syncNow: () => Promise.resolve(),
  answerGuestCard: () => Promise.resolve(),
  deleteSyncedData: () => Promise.resolve(),
  fetchServerCopy: () => Promise.resolve([]),
})
