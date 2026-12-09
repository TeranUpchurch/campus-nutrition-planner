import api from './api'
import { API_MESSAGES } from './apiErrors.js'

export async function generateMealPlan(context, { signal } = {}) {
  const { data } = await api.post('/plans/generate', context, { signal, timeout: 12000 })
  const plan = data?.plan
  if (!plan || typeof plan !== 'object' || Array.isArray(plan)) {
    throw { message: API_MESSAGES.invalid, status: 502, kind: 'invalid', data: null }
  }
  return plan
}
