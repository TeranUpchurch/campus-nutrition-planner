import assert from 'node:assert/strict'
import test from 'node:test'
import {
  FIRST_LOG_DAY,
  dayName,
  foodCountsByDay,
  shortDayName,
  fullDayName,
  isLoggableDay,
  logDayFromParam,
  neighbourDay,
  shiftDay,
  weekOf,
  weekdayInitial,
} from './logDay.js'

const today = '2026-12-07'

test('days move across months, years and daylight-saving changes', () => {
  assert.equal(shiftDay('2026-12-07', -1), '2026-12-06')
  assert.equal(shiftDay('2026-03-01', -1), '2026-02-28')
  assert.equal(shiftDay('2028-03-01', -1), '2028-02-29')
  assert.equal(shiftDay('2026-12-31', 1), '2027-01-01')
  // US clocks change on 2026-03-08 and 2026-11-01.
  assert.equal(shiftDay('2026-03-08', 1), '2026-03-09')
  assert.equal(shiftDay('2026-11-01', -1), '2026-10-31')
})

test('only real days from 2000 through today can be logged', () => {
  assert.equal(isLoggableDay(today, today), true)
  assert.equal(isLoggableDay('2026-12-08', today), false)
  assert.equal(isLoggableDay('2026-02-30', today), false)
  assert.equal(isLoggableDay('1999-12-31', today), false)
  assert.equal(isLoggableDay(FIRST_LOG_DAY, today), true)
})

test('the address can choose a past day; anything else means today', () => {
  assert.equal(logDayFromParam('2026-12-01', today), '2026-12-01')
  for (const value of [null, '', 'yesterday', '2026-12-08', '2026-13-01', '12/01/2026', '<x>'])
    assert.equal(logDayFromParam(value, today), today, String(value))
})

test('the arrows stop at today and at the first loggable day', () => {
  assert.equal(neighbourDay(today, today, -1), '2026-12-06')
  assert.equal(neighbourDay(today, today, 1), null)
  assert.equal(neighbourDay('2026-12-06', today, 1), today)
  assert.equal(neighbourDay(FIRST_LOG_DAY, today, -1), null)
  // A half-typed date in the picker moves from today.
  assert.equal(neighbourDay('2026-1', today, -1), '2026-12-06')
})

test('days are named the way people say them', () => {
  assert.equal(dayName(today, today), 'Today')
  assert.equal(dayName('2026-12-06', today), 'Yesterday')
  assert.equal(dayName('2026-12-05', today), 'Sat, Dec 5')
  assert.equal(dayName('2025-12-05', today), 'Fri, Dec 5, 2025')
  assert.equal(shortDayName('2026-12-06', today), 'Sun, Dec 6')
  assert.equal(fullDayName('2026-12-05'), 'Saturday, December 5, 2026')
  // Not shifted by the machine's time zone (CI also runs in Pacific/Auckland).
  assert.equal(fullDayName('2026-01-01'), 'Thursday, January 1, 2026')
})

test('the week strip shows Monday to Sunday and counts foods per day', () => {
  assert.deepEqual(weekOf('2026-12-07'), [
    '2026-12-07',
    '2026-12-08',
    '2026-12-09',
    '2026-12-10',
    '2026-12-11',
    '2026-12-12',
    '2026-12-13',
  ])
  assert.equal(weekOf('2026-12-06')[0], '2026-11-30')
  assert.equal(weekOf('2027-01-01')[0], '2026-12-28')
  assert.deepEqual(weekOf('2026-12-07').map(weekdayInitial).join(''), 'MTWTFSS')
  assert.deepEqual(
    foodCountsByDay([{ date: '2026-12-06' }, { date: '2026-12-06' }, { date: '2026-12-07' }]),
    { '2026-12-06': 2, '2026-12-07': 1 },
  )
})
