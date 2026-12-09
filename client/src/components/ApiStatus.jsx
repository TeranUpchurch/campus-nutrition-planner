/**
 * Small footer indicator showing whether the front end can reach the API.
 */

import { useEffect, useState } from 'react'
import api from '@/services/api'
import { API_ROUTES } from '@/utils/constants'
import './ApiStatus.css'

/** Shows service availability based on the status endpoint. */
function ApiStatus() {
  const [isConnected, setIsConnected] = useState(null)

  useEffect(() => {
    let isCancelled = false

    api
      .get(API_ROUTES.STATUS)
      .then(() => {
        if (!isCancelled) setIsConnected(true)
      })
      .catch(() => {
        if (!isCancelled) setIsConnected(false)
      })

    return () => {
      isCancelled = true
    }
  }, [])

  let label = 'Connecting…'
  let state = 'pending'

  if (isConnected === true) {
    label = 'Service online'
    state = 'online'
  } else if (isConnected === false) {
    label = 'Service offline'
    state = 'offline'
  }

  return (
    <span className={`api-status api-status--${state}`}>
      <span className="api-status__dot" aria-hidden="true" />
      {label}
    </span>
  )
}

export default ApiStatus
