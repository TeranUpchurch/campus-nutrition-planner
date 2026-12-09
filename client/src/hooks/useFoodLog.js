import { useContext } from 'react'
import { FoodLogContext } from '@/data/foodLogContext'

export function useFoodLog() {
  const context = useContext(FoodLogContext)
  if (!context) throw new Error('useFoodLog requires FoodLogProvider')
  return context
}
