const assert = require('node:assert/strict')
const test = require('node:test')
const { cleanName, nameProblem, isPlainEmail } = require('../src/utils/identity')

// Characters built from code points, so this file never contains an invisible character.
const ch = (...codes) => String.fromCodePoint(...codes)
const RLO = ch(0x202e) // right-to-left override
const ZWSP = ch(0x200b) // zero-width space
const NUL = ch(0)
const CYRILLIC_A = ch(0x430)

test('names lose control, bidi and zero-width characters and extra spaces', () => {
  assert.equal(cleanName(`A${RLO}lex${NUL}`), 'Alex')
  assert.equal(cleanName(`  Ana${ZWSP}  Maria\t\nLopez `), 'Ana Maria Lopez')
  assert.equal(cleanName(`Zoe${ch(0x301)}`), `Zo${ch(0xe9)}`) // decomposed accent -> NFC
  assert.equal(cleanName(ch(0x2066, 0x2069)), '')
  assert.equal(cleanName(42), '')
})

test('names keep real-world characters but not markup or empty values', () => {
  for (const name of [
    "O'Brien",
    `Nguy${ch(0x1ec5)}n V${ch(0x103)}n An`,
    ch(0x674e, 0x5c0f, 0x9f8d),
    'Jean-Luc',
    'Dr. Ada K.',
  ]) {
    assert.equal(nameProblem(cleanName(name)), '', name)
  }
  assert.match(nameProblem(cleanName('<img src=x onerror=alert(1)>')), /< or >/)
  assert.match(nameProblem(cleanName(`${RLO}${NUL}`)), /Enter your name/)
  assert.match(nameProblem('x'.repeat(81)), /up to 80/)
})

test('new emails must be plain ASCII (no look-alike or hidden characters)', () => {
  assert.equal(isPlainEmail('alex+meals@example.edu'), true)
  assert.equal(isPlainEmail(`${CYRILLIC_A}lex@example.com`), false)
  assert.equal(isPlainEmail(`alex@ex${CYRILLIC_A}mple.com`), false)
  assert.equal(isPlainEmail(`al${ZWSP}ex@example.com`), false)
  assert.equal(isPlainEmail(`alex@ex${ch(0xe4)}mple.de`), false)
})
