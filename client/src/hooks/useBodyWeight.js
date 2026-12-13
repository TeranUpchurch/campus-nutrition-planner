import { latestWeight } from '@shared/weight'
import { useProfile } from '@/hooks/useProfile'
import { useWeight } from '@/hooks/useWeight'

/** The latest logged weight, else the profile weight, in kg; null when neither is known. */
export function useBodyWeight() {
  const { days } = useWeight()
  const { profile } = useProfile()
  const logged = latestWeight(days)
  if (logged) return logged.kg
  const kg = Number(profile.weightKg)
  return kg > 0 ? kg : null
}
