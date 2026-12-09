import api from './api'

export async function generateMealPlan(context, { signal } = {}) {
  const { data } = await api.post('/plans/generate', context, { signal, timeout: 12000 })
  return data.plan
}
