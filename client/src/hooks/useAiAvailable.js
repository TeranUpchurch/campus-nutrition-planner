import { useEffect, useState } from 'react'
import api from '@/services/api'

// One request per page load: whether the server has AI meal plans switched on.
// The live site runs without an AI key (it would cost money), so every AI
// choice stays hidden there instead of offering something that cannot work.
let pending = null
const check = () =>
  (pending ??= api
    .get('/plans/status')
    .then(({ data }) => data?.ai === true)
    .catch(() => {
      pending = null
      return false
    }))

export default function useAiAvailable() {
  const [available, setAvailable] = useState(false)
  useEffect(() => {
    let active = true
    check().then((value) => active && setAvailable(value))
    return () => {
      active = false
    }
  }, [])
  return available
}
