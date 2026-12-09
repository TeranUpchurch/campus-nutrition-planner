import { useEffect } from 'react'
import { STORAGE_FREED_EVENT } from '@/data/storageSpace'
import { useToast } from '@/hooks/useToast'
import { t } from '@/i18n'

/** Says so when old meal plans were cleared to make room in a full browser (plan task D5). */
export default function StorageSpaceNotice() {
  const { showToast } = useToast()
  useEffect(() => {
    const onFreed = (event) =>
      showToast({ message: t('storage.freedPlans', { count: event.detail?.plans ?? 0 }) })
    window.addEventListener(STORAGE_FREED_EVENT, onFreed)
    return () => window.removeEventListener(STORAGE_FREED_EVENT, onFreed)
  }, [showToast])
  return null
}
