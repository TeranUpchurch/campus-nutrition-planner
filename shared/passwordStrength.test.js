import assert from 'node:assert/strict'
import test from 'node:test'
import { passwordProblem, passwordStrength } from './passwordStrength.js'

test('easy-to-guess passwords are blocked with a helpful reason', () => {
  for (const password of [
    'password1234',
    'Password1234!',
    'PASSWORD12345',
    '123456789012',
    'aaaaaaaaaaaa',
    'abcabcabcabc',
    'qwertyuiop12',
    'qwertyuiopasdf',
    'abcdefghijklm',
    'poiuytrewq123',
    'iloveyou1234',
    'mypassword!!!!',
    '111122221111',
  ]) {
    assert.ok(passwordProblem(password), password)
  }
  assert.match(
    passwordProblem('jordanlee2026!', { email: 'jordanlee@school.edu', name: 'Jordan Lee' }),
    /name or email/,
  )
})

test('ordinary strong passwords and passphrases are allowed', () => {
  for (const password of [
    'correct horse battery staple',
    'Purple-Kettle-Morning-42',
    'tacos at 9 then calc',
    'Zq8!mR2#vL5@',
    'myjordanbikeisblue',
  ]) {
    assert.equal(
      passwordProblem(password, { email: 'sam@school.edu', name: 'Sam Lee' }),
      '',
      password,
    )
  }
  // The name only matters when it is most of the password.
  assert.equal(passwordProblem('jordan walks to the dining hall', { name: 'Jordan Lee' }), '')
})

test('the meter rewards length and passphrases and explains low scores', () => {
  assert.deepEqual(passwordStrength(''), { score: 0, label: '', tips: [] })
  assert.equal(passwordStrength('short').score, 0)
  assert.equal(passwordStrength('password1234').score, 0)
  const fair = passwordStrength('bluecarpet42')
  assert.ok(fair.score <= 2 && fair.tips.length > 0)
  assert.equal(passwordStrength('correct horse battery staple').label, 'Strong')
  assert.ok(passwordStrength('Purple-Kettle-Morning-42').score >= 3)
})

test('non-text names and emails are ignored rather than crashing', () => {
  assert.equal(
    passwordProblem('correct horse battery staple', { email: { $ne: null }, name: 5 }),
    '',
  )
})
