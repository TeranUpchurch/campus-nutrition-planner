// Device sync API (plan task D2) against the real server, real sign-in and a
// throwaway MongoDB: what the in-memory tests cannot show is the database's own
// behavior (the newer-wins write is one atomic step on a unique index).
import { test, expect } from '@playwright/test'

const TODAY = new Date().toISOString().slice(0, 10)
let counter = 0

/** A signed-in API session (its own cookies and client address) for a new account. */
async function newAccount(playwright, baseURL, label) {
  const n = ++counter + Math.floor(Math.random() * 1e6)
  const api = await playwright.request.newContext({
    baseURL,
    extraHTTPHeaders: {
      'X-CNP-Request': '1',
      'X-Forwarded-For': `10.88.${n % 250}.${(n >> 8) % 250}`,
    },
  })
  const email = `sync-${label}-${Date.now()}-${n}@example.com`
  const signup = await api.post('/api/auth/signup', {
    data: { name: 'Sync Test', email, password: 'plum orchard lantern 42' },
  })
  expect(signup.status()).toBe(201)
  return { api, email }
}

async function signIn(playwright, baseURL, email) {
  const n = Math.floor(Math.random() * 1e6)
  const api = await playwright.request.newContext({
    baseURL,
    extraHTTPHeaders: { 'X-CNP-Request': '1', 'X-Forwarded-For': `10.89.${n % 250}.7` },
  })
  const login = await api.post('/api/auth/login', {
    data: { email, password: 'plum orchard lantern 42' },
  })
  expect(login.status()).toBe(200)
  return api
}

const water = (cups, changedAt) => ({ kind: 'water', recordId: TODAY, data: cups, changedAt })
const push = async (api, changes) => {
  const response = await api.post('/api/sync', { data: { changes } })
  expect(response.status()).toBe(200)
  return (await response.json()).results
}
const pull = async (api, after = 0) => {
  const response = await api.get(`/api/sync?after=${after}`)
  expect(response.status()).toBe(200)
  return response.json()
}

test.describe('Device sync API (plan task D2)', () => {
  test('two devices of one account share entries; another account sees none', async ({
    playwright,
    baseURL,
  }) => {
    const { api: laptop, email } = await newAccount(playwright, baseURL, 'two')
    const phone = await signIn(playwright, baseURL, email)
    const { api: stranger } = await newAccount(playwright, baseURL, 'other')

    expect(await (await laptop.get('/api/sync/status')).json()).toEqual({ enabled: true })
    const [result] = await push(laptop, [water(3, new Date().toISOString())])
    expect(result.status).toBe('accepted')
    const pulled = await pull(phone)
    expect(pulled.records.map((record) => [record.kind, record.data])).toEqual([['water', 3]])
    expect((await pull(stranger)).records).toEqual([])

    // The later edit wins, even when the older one arrives last.
    const later = new Date(Date.now() + 1000).toISOString()
    const earlier = new Date(Date.now() - 60_000).toISOString()
    expect((await push(phone, [water(5, later)]))[0].status).toBe('accepted')
    const stale = await push(laptop, [water(4, earlier)])
    expect(stale[0].status).toBe('kept-newer')
    expect(stale[0].record.data).toBe(5)
    expect((await pull(laptop, pulled.cursor)).records.map((record) => record.data)).toEqual([5])

    // Deleting the server copy leaves the other account alone.
    await push(stranger, [water(1, new Date().toISOString())])
    expect((await laptop.delete('/api/sync', { data: {} })).status()).toBe(204)
    expect((await pull(phone)).records).toEqual([])
    expect((await pull(stranger)).records).toHaveLength(1)
    for (const api of [laptop, phone, stranger]) await api.dispose()
  })

  test('simultaneous pushes of one entry keep exactly the newest', async ({
    playwright,
    baseURL,
  }) => {
    const { api } = await newAccount(playwright, baseURL, 'race')
    const base = Date.now() - 30_000
    const edits = Array.from({ length: 12 }, (_, index) =>
      water(index + 1, new Date(base + index * 1000).toISOString()),
    )
    // Sent in a shuffled order, all at once.
    const shuffled = [...edits].sort(() => Math.random() - 0.5)
    await Promise.all(shuffled.map((edit) => push(api, [edit])))
    const { records } = await pull(api)
    expect(records).toHaveLength(1)
    expect(records[0].data).toBe(12)
    await api.dispose()
  })

  test('guests are refused', async ({ playwright, baseURL }) => {
    const api = await playwright.request.newContext({
      baseURL,
      extraHTTPHeaders: { 'X-CNP-Request': '1', 'X-Forwarded-For': '10.90.1.1' },
    })
    expect((await api.get('/api/sync')).status()).toBe(401)
    expect((await api.post('/api/sync', { data: { changes: [water(1)] } })).status()).toBe(401)
    await api.dispose()
  })
})
