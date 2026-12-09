import assert from 'node:assert/strict'
import test from 'node:test'
import { NOTE_LIMIT, readNotes, validateNote, withNote } from './notes.js'

test('a note is saved per day, trimmed; an empty note removes the day', () => {
  let notes = withNote({}, '2026-12-07', '  Felt hungry after lunch \n')
  assert.deepEqual(notes, { '2026-12-07': 'Felt hungry after lunch' })
  notes = withNote(notes, '2026-12-06', 'Gym day')
  assert.deepEqual(withNote(notes, '2026-12-07', '   '), { '2026-12-06': 'Gym day' })
})

test('notes are for today or earlier, and limited in length', () => {
  assert.equal(validateNote('ok', '2026-12-07', '2026-12-07'), '')
  assert.ok(validateNote('ok', '2026-12-08', '2026-12-07'))
  assert.ok(validateNote('ok', '2026-02-30', '2026-12-07'))
  assert.ok(validateNote('x'.repeat(NOTE_LIMIT + 1), '2026-12-07', '2026-12-07'))
  assert.equal(validateNote('x'.repeat(NOTE_LIMIT), '2026-12-07', '2026-12-07'), '')
})

test('stored notes that cannot be read are dropped with a warning', () => {
  assert.deepEqual(readNotes(''), { notes: {}, storageWarning: '' })
  assert.deepEqual(readNotes('{"2026-12-07":"Hi"}').notes, { '2026-12-07': 'Hi' })
  const mixed = readNotes(
    JSON.stringify({
      '2026-12-07': 'Hi',
      bad: 'x',
      '2026-12-06': 5,
      '2026-12-05': ' ',
      '2026-12-04': 'x'.repeat(NOTE_LIMIT + 1),
    }),
  )
  assert.deepEqual(mixed.notes, { '2026-12-07': 'Hi' })
  assert.ok(mixed.storageWarning)
  for (const raw of ['[]', 'null', '{', '"x"']) assert.deepEqual(readNotes(raw).notes, {}, raw)
})
