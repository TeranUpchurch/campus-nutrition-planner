import assert from 'node:assert/strict'
import test from 'node:test'
import { buildDataExport, exportFileName } from './dataExport.js'

const storage = (entries) => ({
  getItem: (key) => (key in entries ? entries[key] : null),
  get length() {
    return Object.keys(entries).length
  },
  key: (index) => Object.keys(entries)[index] ?? null,
})

test('an export holds only the chosen account’s data, plus device settings', () => {
  const entries = {
    'cnp.foodLog.v1': '[{"id":"guest"}]',
    'cnp.foodLog.v1.user.u1': '[{"id":"mine"}]',
    'cnp.foodLog.v1.user.u2': '[{"id":"other"}]',
    'cnp.water.v1.user.u1': '{"2026-12-08":3}',
    'cnp.notes.v1.user.u1': 'not json',
    'cnp.theme.v1': 'dark',
  }
  const result = buildDataExport(storage(entries), 'u1', '2026-12-08T10:00:00.000Z')
  assert.deepEqual(result, {
    app: 'Campus Nutrition Planner',
    exportedAt: '2026-12-08T10:00:00.000Z',
    owner: 'signed-in account',
    data: {
      foodLog: [{ id: 'mine' }],
      water: { '2026-12-08': 3 },
      notes: 'not json',
      theme: 'dark',
    },
  })
  assert.deepEqual(buildDataExport(storage(entries), null, 'x').data.foodLog, [{ id: 'guest' }])
  assert.equal(buildDataExport(storage(entries), null, 'x').owner, 'guest')
  assert.equal(exportFileName('2026-12-08T10:00:00.000Z'), 'campus-nutrition-data-2026-12-08.json')
})

test('saved meal plans for each day are included, for the chosen account only', () => {
  const entries = {
    'cnp.plan.v1.user.u1.date.2026-12-08': '{"id":"p1"}',
    'cnp.plan.v1.user.u2.date.2026-12-08': '{"id":"other"}',
    'cnp.plan.v1.date.2026-12-07': '{"id":"guest"}',
  }
  assert.deepEqual(buildDataExport(storage(entries), 'u1', 'x').data.mealPlans, {
    '2026-12-08': { id: 'p1' },
  })
  assert.deepEqual(buildDataExport(storage(entries), null, 'x').data.mealPlans, {
    '2026-12-07': { id: 'guest' },
  })
})
