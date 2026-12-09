import assert from 'node:assert/strict'
import test from 'node:test'
import { DISPLAY_LOCALE, formatDate, formatNumber } from './locale.js'

test('numbers use the display locale and never show NaN or Infinity', () => {
  assert.equal(DISPLAY_LOCALE, 'en-US')
  assert.equal(formatNumber(2633), '2,633')
  assert.equal(formatNumber(122.2222), '122.22')
  assert.equal(formatNumber(0.00012, { maximumFractionDigits: 4 }), '0.0001')
  for (const value of [NaN, Infinity, undefined, null]) assert.equal(formatNumber(value), '-')
})

test('dates use the display locale in the requested time zone', () => {
  const instant = new Date('2026-12-07T06:30:00Z') // Dec 6, 10:30 pm in Los Angeles
  const options = {
    timeZone: 'America/Los_Angeles',
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }
  assert.equal(formatDate(instant, options), 'Sun, Dec 6')
  assert.equal(formatDate(instant, { ...options, timeZone: 'America/New_York' }), 'Mon, Dec 7')
})
