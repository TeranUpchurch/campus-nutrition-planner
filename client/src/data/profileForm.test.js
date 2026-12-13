import assert from 'node:assert/strict'
import test from 'node:test'
import {
  heightFromFeetInches,
  invalidProps,
  toggleListValue,
  weightForDisplay,
  weightInputToKg,
} from './profileForm.js'
import { feetInchesToCm, lbToKg } from '../../../shared/profile.js'

test('typed weight is stored in kg with one decimal, from kg or lb', () => {
  assert.equal(weightInputToKg('70', 'kg'), '70')
  assert.equal(weightInputToKg('70.26', 'kg'), '70.3')
  assert.equal(weightInputToKg('154', 'lb'), String(Math.round(lbToKg(154) * 10) / 10))
  assert.equal(weightInputToKg('', 'lb'), '')
  assert.equal(weightInputToKg('abc', 'kg'), null)
})

test('stored kg is shown in the chosen unit, and blank stays blank', () => {
  assert.equal(weightForDisplay('70', 'kg'), '70')
  assert.equal(weightForDisplay('70', 'lb'), '154.3')
  assert.equal(weightForDisplay('', 'lb'), '')
  assert.equal(weightForDisplay(undefined, 'kg'), '')
  // kg -> lb -> kg round-trips to the same stored value.
  assert.equal(weightInputToKg(weightForDisplay('70', 'lb'), 'lb'), '70')
})

test('feet and inches become cm only when both are filled in', () => {
  assert.equal(
    heightFromFeetInches('5', '9'),
    String(Math.round(feetInchesToCm('5', '9') * 10) / 10),
  )
  assert.equal(heightFromFeetInches('5', ''), null)
  assert.equal(heightFromFeetInches('', '9'), null)
})

test('restrictions toggle on and off without changing the original list', () => {
  const list = ['peanut']
  assert.deepEqual(toggleListValue(list, 'dairy'), ['peanut', 'dairy'])
  assert.deepEqual(toggleListValue(list, 'peanut'), [])
  assert.deepEqual(list, ['peanut'])
})

test('invalid fields are marked and linked to their error', () => {
  assert.deepEqual(invalidProps({ age: 'Too young' }, 'age'), {
    'aria-invalid': true,
    'aria-describedby': 'profile-age-error',
  })
  assert.deepEqual(invalidProps({}, 'age'), { 'aria-invalid': undefined })
})
