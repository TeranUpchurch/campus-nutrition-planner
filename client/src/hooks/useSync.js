import { useContext } from 'react'
import { SyncContext } from '@/data/syncContext'

/** Device sync status and "Sync now". */
export default function useSync() {
  return useContext(SyncContext)
}
