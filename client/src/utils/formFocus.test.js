import assert from 'node:assert/strict'
import test from 'node:test'
import { focusFirstInvalid } from './formFocus.js'

const now = (callback) => callback()

function element(name, { focusable = true, children = [] } = {}) {
  return {
    name,
    focused: false,
    matches: () => focusable,
    querySelector: () => children[0] ?? null,
    focus() {
      this.focused = true
    },
  }
}

test('focuses the first invalid field', () => {
  const field = element('age')
  const form = { querySelector: (selector) => (selector.includes('aria-invalid') ? field : null) }
  focusFirstInvalid(form, { schedule: now })
  assert.equal(field.focused, true)
})

test('focuses the first control inside an invalid group such as a radiogroup', () => {
  const radio = element('female')
  const group = element('sex', { focusable: false, children: [radio] })
  focusFirstInvalid({ querySelector: () => group }, { schedule: now })
  assert.equal(group.focused, false)
  assert.equal(radio.focused, true)
})

test('does nothing when the form is valid or missing, and waits for the render', () => {
  assert.doesNotThrow(() => focusFirstInvalid({ querySelector: () => null }, { schedule: now }))
  assert.doesNotThrow(() => focusFirstInvalid(null, { schedule: now }))
  let scheduled
  const field = element('age')
  focusFirstInvalid(
    { querySelector: () => field },
    { schedule: (callback) => (scheduled = callback) },
  )
  assert.equal(field.focused, false)
  scheduled()
  assert.equal(field.focused, true)
})
