import assert from 'node:assert/strict'
import { test } from 'node:test'
import { closedPeriod } from './closedPeriod.js'

const menu = (date, hours, name = 'Café Closed') => ({
  date,
  hours: {
    daily: [],
    weekly: [
      { name: 'Breakfast', hours: 'Mon-Fri, 7:00 am - 10:00 am' },
      { name, hours },
    ],
  },
})

test('a date inside the listed break names it, across New Year too', () => {
  assert.equal(closedPeriod(menu('2026-12-21', 'Dec 21 - Jan 3')), 'Dec 21 – Jan 3')
  assert.equal(closedPeriod(menu('2026-12-31', 'Dec 21 - Jan 3')), 'Dec 21 – Jan 3')
  assert.equal(closedPeriod(menu('2027-01-03', 'Dec 21 - Jan 3')), 'Dec 21 – Jan 3')
  assert.equal(closedPeriod(menu('2026-03-15', 'March 14 – March 22')), 'March 14 – March 22')
  assert.equal(closedPeriod(menu('2026-11-26', 'Nov 26')), 'Nov 26')
})

test('a break that has not started, is over, or cannot be read says nothing', () => {
  assert.equal(closedPeriod(menu('2026-12-20', 'Dec 21 - Jan 3')), null)
  assert.equal(closedPeriod(menu('2027-01-04', 'Dec 21 - Jan 3')), null)
  assert.equal(closedPeriod(menu('2026-03-23', 'Mar 14 - Mar 22')), null)
  assert.equal(closedPeriod(menu('2026-12-21', 'Mon-Sun, all day')), null)
  assert.equal(closedPeriod(menu('2026-12-21', 'Dec 21 - Jan 3', 'Breakfast')), null)
  assert.equal(closedPeriod({ date: '2026-12-21' }), null)
  assert.equal(
    closedPeriod({ date: '', hours: { weekly: [{ name: 'Closed', hours: 'Dec 21' }] } }),
    null,
  )
  assert.equal(closedPeriod(null), null)
})
