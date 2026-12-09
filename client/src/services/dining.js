import api from './api'
import { normalizeDiningFood, normalizeDiningMenu } from '@/data/dining'

export async function fetchDiningMenu(schoolId, date, signal) {
  const response = await api.get(`/dining/${encodeURIComponent(schoolId)}`, {
    params: { date },
    signal,
    timeout: 20000,
  })
  return normalizeDiningMenu(response.data, schoolId)
}

export async function fetchDiningFood(schoolId, date, mealId, stationId, itemId, signal) {
  const response = await api.get(`/dining/${encodeURIComponent(schoolId)}/food`, {
    params: { date, meal: mealId, station: stationId, item: itemId },
    signal,
    timeout: 20000,
  })
  return normalizeDiningFood(response.data)
}
