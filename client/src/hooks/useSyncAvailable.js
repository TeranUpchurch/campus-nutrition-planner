import { useEffect, useState } from 'react'
import api from '@/services/api'

/**
 * Whether the server has device sync switched on, for guests too. Pages use it
 * to say whether entries sync (sign-in note, Help). `useSync().enabled` is only
 * true for a signed-in user, because it controls syncing itself.
 */
export default function useSyncAvailable() {
  const [available, setAvailable] = useState(false)
  useEffect(() => {
    let active = true
    api
      .get('/sync/status')
      .then(({ data }) => active && setAvailable(data?.enabled === true))
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])
  return available
}
