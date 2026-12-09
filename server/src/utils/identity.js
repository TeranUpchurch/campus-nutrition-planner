/**
 * Cleaning for names and emails supplied at sign-up (AGENT_NOTES issues 60, 61).
 * Existing accounts are never rewritten; sign-in keeps the original email rules
 * so nobody is locked out by a stricter check.
 */

// Code point ranges removed from names: control characters, and invisible
// formatting characters that can reorder or hide text. Listed as numbers so the
// source never contains an invisible character.
const INVISIBLE_RANGES = [
  [0x0000, 0x001f], // C0 controls (tabs and newlines become spaces first)
  [0x007f, 0x009f], // DEL and C1 controls
  [0x061c, 0x061c], // Arabic letter mark
  [0x200b, 0x200f], // zero-width space/joiners, LTR/RTL marks
  [0x202a, 0x202e], // bidi embeddings and overrides
  [0x2060, 0x2069], // word joiner, invisible operators, bidi isolates
  [0xfeff, 0xfeff], // byte order mark
]

const isInvisible = (char) => {
  const code = char.codePointAt(0)
  return INVISIBLE_RANGES.some(([start, end]) => code >= start && code <= end)
}

/** NFC, invisible and control characters removed, whitespace collapsed. */
function cleanName(value) {
  if (typeof value !== 'string') return ''
  const spaced = value.normalize('NFC').replace(/\s+/g, ' ')
  return [...spaced]
    .filter((char) => !isInvisible(char))
    .join('')
    .replace(/ {2,}/g, ' ')
    .trim()
}

/** A problem with a cleaned name, or '' when it is acceptable. */
function nameProblem(name) {
  if (!name || name.length > 80) return 'Enter your name (up to 80 characters).'
  if (/[<>]/.test(name)) return 'Names cannot include < or >.'
  return ''
}

/**
 * New accounts use plain ASCII email addresses. That rules out look-alike letters
 * from other scripts (a Cyrillic "а" in place of a Latin "a") and hidden characters
 * that would let one person register copies of someone else's address.
 */
function isPlainEmail(email) {
  return /^[\x21-\x7e]+$/.test(email)
}

module.exports = { cleanName, nameProblem, isPlainEmail }
