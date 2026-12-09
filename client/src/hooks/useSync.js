import { useContext } from 'react'
import { SyncContext } from '@/data/syncContext'

/** Device sync status and "Sync now" (plan task D3). */
export default function useSync() {
  return useContext(SyncContext)
}
