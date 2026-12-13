import assert from 'node:assert/strict'
import test from 'node:test'
import {
  emptyScheduleEvent,
  eventsForDay,
  findScheduleConflicts,
  formatScheduleTime,
  normalizeScheduleEvent,
  restoreScheduleEvent,
  validateScheduleEvent,
} from '../../../shared/schedule.js'

const lecture = {
  id: 'lecture',
  title: 'Biology',
  type: 'class',
  days: [1, 3, 5],
  startTime: '09:00',
  endTime: '10:00',
  location: 'Science Hall',
}

test('requires a name, a weekday, and both times before saving', () => {
  assert.deepEqual(Object.keys(validateScheduleEvent(emptyScheduleEvent())), [
    'title',
    'days',
    'startTime',
    'endTime',
  ])
  assert.deepEqual(validateScheduleEvent(lecture), {})
})

test('normalizes repeated weekdays, whitespace, and malformed stored entries', () => {
  assert.deepEqual(
    normalizeScheduleEvent({ ...lecture, title: ' Biology ', days: [5, 1, 1, 0, 9] }),
    { ...lecture, title: 'Biology', days: [1, 5, 0] },
  )
  for (const value of [null, false, 'invalid', {}]) {
    assert.ok(Object.keys(validateScheduleEvent(value)).length > 0)
  }
})

test('rejects invalid times, zero-length events, and reversed time ranges', () => {
  for (const endTime of ['09:00', '08:59', '24:00', '10:60', '10:0', 'not a time']) {
    assert.ok(validateScheduleEvent({ ...lecture, endTime }).endTime)
  }
  assert.ok(validateScheduleEvent({ ...lecture, startTime: '9:00' }).startTime)
  assert.ok(validateScheduleEvent({ ...lecture, type: 'unknown' }).type)
})

test('detects overlaps only on shared days and excludes an edited event itself', () => {
  const work = { ...lecture, id: 'work', title: 'Work', days: [3, 6], startTime: '09:30' }
  assert.deepEqual(findScheduleConflicts(work, [lecture]), [
    { id: 'lecture', title: 'Biology', days: [3] },
  ])
  assert.deepEqual(findScheduleConflicts(lecture, [lecture]), [])
  assert.deepEqual(findScheduleConflicts({ ...work, days: [2] }, [lecture]), [])
  assert.deepEqual(findScheduleConflicts(emptyScheduleEvent(), [lecture]), [])
})

test('allows adjacent events and detects an event completely inside another', () => {
  assert.deepEqual(
    findScheduleConflicts({ ...lecture, id: 'next', startTime: '10:00', endTime: '11:00' }, [
      lecture,
    ]),
    [],
  )
  assert.deepEqual(
    findScheduleConflicts({ ...lecture, id: 'before', startTime: '08:00', endTime: '09:00' }, [
      lecture,
    ]),
    [],
  )
  assert.equal(
    findScheduleConflicts({ ...lecture, id: 'inside', startTime: '09:15', endTime: '09:45' }, [
      lecture,
    ]).length,
    1,
  )
})

test('groups and sorts a day without changing the saved events', () => {
  const earlier = { ...lecture, id: 'early', startTime: '08:00', endTime: '08:30' }
  const saturday = { ...lecture, id: 'saturday', days: [6] }
  const events = [lecture, saturday, earlier]
  assert.deepEqual(
    eventsForDay(events, 1).map((event) => event.id),
    ['early', 'lecture'],
  )
  assert.deepEqual(eventsForDay(events, 0), [])
  assert.deepEqual(
    events.map((event) => event.id),
    ['lecture', 'saturday', 'early'],
  )
})

test('formats midnight, noon, and afternoon without timezone conversion', () => {
  assert.equal(formatScheduleTime('00:05'), '12:05 AM')
  assert.equal(formatScheduleTime('12:00'), '12:00 PM')
  assert.equal(formatScheduleTime('15:30'), '3:30 PM')
})

test('Undo puts a deleted event back in its place, once', () => {
  const [a, b, c] = ['a', 'b', 'c'].map((id) => ({ id, title: id }))
  assert.deepEqual(restoreScheduleEvent([a, c], b, 1), [a, b, c])
  // Already restored: unchanged, not duplicated.
  const restored = [a, b, c]
  assert.equal(restoreScheduleEvent(restored, b, 1), restored)
  // The list shrank since the delete: it goes at the end.
  assert.deepEqual(restoreScheduleEvent([a], c, 2), [a, c])
  assert.deepEqual(restoreScheduleEvent([], a, 0), [a])
})
