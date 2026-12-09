import assert from 'node:assert/strict'
import test from 'node:test'
import { automaticPlanDays, loadWeekPlans, storeDatedPlan } from './savedPlans.js'
import { datedPlanKey } from '../../../shared/planningWeek.js'
import { compactLog, planningContextKey } from '../../../shared/planningContext.js'
const sample = (date, id) => ({
  version: 1,
  id,
  date,
  schoolId: 'pacific',
  contextKey: '{}',
  mode: 'rules',
  notice: '',
  menu: { signature: 'menu', cafe: { name: 'Marketplace' } },
  settings: { duration: 25, buffer: 10 },
  goals: { calories: 2000, protein: 80, carbs: 250, fat: 70 },
  warnings: [],
  meals: [],
})
const memory = () => {
  const data = new Map()
  return { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) }
}
test('weekly storage preserves separate dates, legacy daily plans, and account boundaries', () => {
  const storage = memory()
  storage.setItem('cnp.plan.v1', JSON.stringify(sample('2026-11-02', 'legacy')))
  assert.equal(loadWeekPlans(storage, 'cnp.plan.v1', '2026-11-02')['2026-11-02'].plan.id, 'legacy')
  assert.equal(storeDatedPlan(storage, 'cnp.plan.v1', sample('2026-11-03', 'tomorrow')).warning, '')
  storeDatedPlan(storage, 'cnp.plan.v1.user.person', sample('2026-11-03', 'private'))
  const week = loadWeekPlans(storage, 'cnp.plan.v1', '2026-11-02')
  assert.equal(week['2026-11-02'].plan.id, 'legacy')
  assert.equal(week['2026-11-03'].plan.id, 'tomorrow')
  assert.equal(week['2026-11-04'].plan, null)
  assert.equal(
    loadWeekPlans(storage, 'cnp.plan.v1.user.person', '2026-11-02')['2026-11-03'].plan.id,
    'private',
  )
  assert.equal(
    loadWeekPlans(storage, 'cnp.plan.v1.user.other', '2026-11-02')['2026-11-03'].plan,
    null,
  )
  assert.equal(JSON.parse(storage.getItem('cnp.plan.v1')).id, 'legacy')
})
test('corrupt days and storage failures are visible without discarding other saved days or in-memory plans', () => {
  const storage = memory()
  storeDatedPlan(storage, 'plans', sample('2026-11-03', 'valid'))
  storage.setItem(datedPlanKey('plans', '2026-11-02'), '{broken')
  const week = loadWeekPlans(storage, 'plans', '2026-11-02')
  assert.ok(week['2026-11-02'].warning)
  assert.equal(week['2026-11-03'].plan.id, 'valid')
  const broken = {
    getItem: () => {
      throw new Error('blocked')
    },
    setItem: () => {
      throw new Error('quota')
    },
  }
  assert.ok(loadWeekPlans(broken, 'plans', '2026-11-02')['2026-11-02'].warning)
  const plan = sample('2026-11-02', 'in-memory')
  const saved = storeDatedPlan(broken, 'plans', plan)
  assert.equal(saved.plan, plan)
  assert.ok(saved.warning)
})

test('automatic planning fills the week and only refreshes dates affected by a food log', () => {
  const today = '2026-11-06'
  const tomorrow = '2026-11-07'
  const sunday = '2026-11-08'
  const upcoming = [today, tomorrow, sunday]
  const buildInputs = (entries) =>
    Object.fromEntries(
      upcoming.map((date) => [
        date,
        {
          useAI: true,
          contextKey: planningContextKey({
            schoolId: 'ucla',
            date,
            profile: {
              age: 21,
              sex: 'female',
              heightCm: 165,
              weightKg: 65,
              activityLevel: 'moderate',
              goal: 'maintain',
              dietPreference: 'omnivore',
              restrictions: [],
              focus: 'balanced',
            },
            events: [],
            logs: compactLog(entries, date),
          }),
        },
      ]),
    )
  const inputs = buildInputs([])
  assert.deepEqual(automaticPlanDays(upcoming, today, inputs, {}), upcoming)

  const storage = memory()
  for (const date of upcoming) {
    storeDatedPlan(storage, 'plans', {
      ...sample(date, 'plan-' + date),
      schoolId: 'ucla',
      contextKey: inputs[date].contextKey,
      requestedAI: true,
    })
  }
  const saved = loadWeekPlans(storage, 'plans', today)
  // An AI request can produce a valid rules fallback without needing another attempt.
  assert.deepEqual(automaticPlanDays(upcoming, today, inputs, saved), [])

  const log = { id: 'pizza', date: today, meal: 'lunch', servings: 2, nutrients: { calories: 600 } }
  assert.deepEqual(automaticPlanDays(upcoming, tomorrow, buildInputs([log]), saved), [today])
  assert.deepEqual(automaticPlanDays(upcoming, today, inputs, saved, saved[tomorrow].plan.id), [
    tomorrow,
  ])
  assert.deepEqual(
    automaticPlanDays(
      upcoming,
      today,
      { ...inputs, [today]: { ...inputs[today], useAI: false } },
      saved,
    ),
    [today],
  )
})
