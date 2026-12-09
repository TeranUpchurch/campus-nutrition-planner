// Daily notes (plan task M9). Approved by the owner on 2026-12-08 as a new
// storage key, per account like the food log: { "2026-12-07": "Felt hungry after lunch" }.
// Notes stay in this browser; nothing sends them to the server or the AI planner.
import { validLogDate } from './foodLog.js'

export const NOTES_STORAGE_KEY = 'cnp.notes.v1'
export const NOTE_LIMIT = 1000

/** Stored notes; unreadable days are dropped with a warning, never a blank page. */
export function readNotes(raw) {
  if (!raw) return { notes: {}, storageWarning: '' }
  try {
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))
      throw new Error('Invalid notes')
    const entries = Object.entries(parsed)
    const notes = Object.fromEntries(
      entries.filter(
        ([date, text]) =>
          validLogDate(date) &&
          typeof text === 'string' &&
          text.trim() &&
          text.length <= NOTE_LIMIT,
      ),
    )
    return {
      notes,
      storageWarning:
        Object.keys(notes).length === entries.length ? '' : 'Some notes could not be loaded.',
    }
  } catch {
    return { notes: {}, storageWarning: 'Your notes could not be loaded.' }
  }
}

/** An error message for a note, or '' when it can be saved. */
export function validateNote(text, date, today) {
  if (!validLogDate(date) || date > today) return 'Choose today or an earlier day.'
  if (typeof text !== 'string' || text.length > NOTE_LIMIT)
    return `Keep notes under ${NOTE_LIMIT.toLocaleString('en-US')} characters.`
  return ''
}

/** The notes after saving `text` on `date`; an empty note removes the day. */
export function withNote(notes, date, text) {
  const updated = { ...notes }
  const trimmed = text.trim()
  if (trimmed) updated[date] = trimmed
  else delete updated[date]
  return updated
}
