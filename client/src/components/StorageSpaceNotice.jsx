import { useEffect } from 'react'
import { STORAGE_FREED_EVENT } from '@/data/storageSpace'
import { useToast } from '@/hooks/useToast'
import { formatNumber } from '@shared/locale'

/** Says so when old meal plans were cleared to make room in a full browser (plan task D5). */
export default function StorageSpaceNotice() {
  const { showToast } = useToast()
  useEffect(() => {
    const onFreed = (event) =>
      showToast({
        message:
          (event.detail?.plans ?? 0) === 1
            ? `This browser was full, so ${formatNumber(event.detail?.plans ?? 0)} meal plan from more than two weeks ago was cleared to make room.`
            : `This browser was full, so ${formatNumber(event.detail?.plans ?? 0)} meal plans from more than two weeks ago were cleared to make room.`,
      })
    window.addEventListener(STORAGE_FREED_EVENT, onFreed)
    return () => window.removeEventListener(STORAGE_FREED_EVENT, onFreed)
  }, [showToast])
  return null
}
