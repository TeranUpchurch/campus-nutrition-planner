import api from './api'

export async function fetchDiningMenu(schoolId, date, signal) {
  const response = await api.get(`/dining/${encodeURIComponent(schoolId)}`, {
    params: { date },
    signal,
    timeout: 20000,
  })
  return response.data
}

export async function fetchDiningFood(schoolId, date, mealId, stationId, itemId, signal) {
  const response = await api.get(`/dining/${encodeURIComponent(schoolId)}/food`, {
    params: { date, meal: mealId, station: stationId, item: itemId },
    signal,
    timeout: 20000,
  })
  return response.data
}
