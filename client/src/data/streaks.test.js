import assert from 'node:assert/strict'
import test from 'node:test'
import { loggingMessage, loggingRun } from './streaks.js'

const today = '2026-12-07'
const on = (...dates) => dates.map((date, index) => ({ id: String(index), date }))

test('a run counts days with food in a row, through today or yesterday', () => {
  assert.deepEqual(loggingRun(on('2026-12-07', '2026-12-06', '2026-12-05', '2026-12-03'), today), {
    days: 3,
    loggedToday: true,
  })
  // Not logged today yet: the run through yesterday still counts.
  assert.deepEqual(loggingRun(on('2026-12-06', '2026-12-05'), today), {
    days: 2,
    loggedToday: false,
  })
  assert.deepEqual(loggingRun(on('2026-12-05'), today), { days: 0, loggedToday: false })
  // Several foods on one day count once; across a month end too.
  assert.equal(loggingRun(on('2026-12-01', '2026-12-01', '2026-11-30'), '2026-12-01').days, 2)
})

test('runs show from 2 days; a return after 2+ days off gets a welcome; endings say nothing', () => {
  assert.deepEqual(loggingMessage(on('2026-12-07', '2026-12-06'), today), {
    kind: 'run',
    days: 2,
    loggedToday: true,
  })
  assert.equal(loggingMessage(on('2026-12-07'), today), null) // first day ever
  assert.equal(loggingMessage([], today), null)
  assert.deepEqual(loggingMessage(on('2026-12-07', '2026-12-04'), today), { kind: 'welcome' })
  // One day off is not a break worth mentioning.
  assert.equal(loggingMessage(on('2026-12-07', '2026-12-05'), today), null)
  // A run that ended is never mentioned.
  assert.equal(loggingMessage(on('2026-12-05', '2026-12-04', '2026-12-03'), today), null)
})
