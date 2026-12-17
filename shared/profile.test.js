import assert from 'node:assert/strict'
import test from 'node:test'
import { cmToFtIn } from './profile.js'

test('cm become feet and inches without ever showing 12 inches', () => {
  // 182.8 cm = 71.97 in, which rounds to 6 ft 0 in, not 5 ft 12 in.
  assert.deepEqual(cmToFtIn(182.8), { feet: 6, inches: 0 })
  assert.deepEqual(cmToFtIn(152.3), { feet: 5, inches: 0 }) // 59.96 in
  assert.deepEqual(cmToFtIn(213.3), { feet: 7, inches: 0 }) // 83.98 in
  assert.deepEqual(cmToFtIn(175), { feet: 5, inches: 8.9 }) // 68.90 in
  assert.deepEqual(cmToFtIn('170.2'), { feet: 5, inches: 7 }) // 67.01 in
})
