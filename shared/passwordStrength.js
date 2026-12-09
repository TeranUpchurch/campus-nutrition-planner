// Password guidance for sign-up and password changes (plan task S8). The
// owner chose a meter and a bundled list only: nothing is sent to an outside
// service. Blocking is reserved for passwords that are easy to guess; the
// meter itself is advice and never blocks.

// Well-known passwords that pass a 12-character minimum (lowercase).
const COMMON = new Set([
  '123456789012',
  '1234567890123',
  '12345678901234',
  '123123123123',
  '111111111111',
  '000000000000',
  '121212121212',
  '123456123456',
  '987654321098',
  'password1234',
  'password12345',
  'password123456',
  'passwordpassword',
  'password1password1',
  'mypassword123',
  'qwertyuiop12',
  'qwertyuiop123',
  'qwerty123456',
  'qwertyqwerty',
  '1q2w3e4r5t6y',
  '1qaz2wsx3edc',
  'qazwsxedcrfv',
  'asdfghjkl123',
  'zxcvbnm12345',
  'abc123456789',
  'abcdefghijkl',
  'abcd12345678',
  'iloveyou1234',
  'iloveyou12345',
  'iloveyouiloveyou',
  'letmein12345',
  'welcome12345',
  'welcome123456',
  'administrator',
  'administrator1',
  'changeme1234',
  'trustno11234',
  'football1234',
  'baseball1234',
  'basketball12',
  'basketball123',
  'superman1234',
  'princess1234',
  'sunshine1234',
  'starwars1234',
  'pokemon12345',
  'computer1234',
  'internet1234',
  'whatever1234',
  'dragon123456',
  'monkey123456',
  'master123456',
  'shadow123456',
  'michael12345',
  'jennifer1234',
  'liverpool123',
  'chocolate123',
  'samsung12345',
  'nutrition123',
  'nutrition1234',
  'campusnutrition',
  'college12345',
  'student12345',
  'university123',
])

const ROWS = [
  'qwertyuiopasdfghjklzxcvbnm',
  'qwertyuiop',
  'asdfghjkl',
  'zxcvbnm',
  '1234567890',
  'abcdefghijklmnopqrstuvwxyz',
]

/** True when the text is one straight run along a keyboard row or the alphabet (either way). */
function isRun(text) {
  if (text.length < 6) return false
  return ROWS.some((row) => {
    const both = [row + row, [...row].reverse().join('') + [...row].reverse().join('')]
    return both.some((line) => line.includes(text))
  })
}

/** The repeated unit if the text is a short pattern repeated, like "abcabcabcabc". */
function isRepeated(text) {
  for (let size = 1; size <= text.length / 2; size++) {
    if (text.length % size === 0 && text.slice(0, size).repeat(text.length / size) === text)
      return true
  }
  return false
}

const words = (value) =>
  String(value || '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((part) => part.length >= 4)

/**
 * Why a password is too easy to guess, or '' when it is fine. Length rules are
 * checked separately (12 to 128 characters).
 */
export function passwordProblem(password, { email = '', name = '' } = {}) {
  // Callers may pass request data as is: anything that is not text is ignored.
  if (typeof email !== 'string') email = ''
  if (typeof name !== 'string') name = ''
  if (typeof password !== 'string' || !password) return ''
  const lower = password.toLowerCase()
  const bare = lower.replace(/[^a-z0-9]/g, '')
  if (COMMON.has(lower) || COMMON.has(bare))
    return 'This is a very common password. Try a few unrelated words instead.'
  if (isRepeated(lower) || new Set(lower).size <= 3)
    return 'This repeats the same characters. Try a few unrelated words instead.'
  if (isRun(bare) || (isRun(bare.replace(/\d+$/, '')) && bare.replace(/\d+$/, '').length >= 8))
    return 'This follows the keyboard or the alphabet. Try a few unrelated words instead.'
  if (/^(?:my)?pass(?:word)?[\d\W_]*$/.test(lower) || /^[\d\W_]*pass(?:word)?$/.test(lower))
    return 'This is a very common password. Try a few unrelated words instead.'
  // Mostly made of the person's own name or email address (any part of it).
  const personal = [...words(email.replace('@', ' ')), ...words(name)].sort(
    (a, b) => b.length - a.length,
  )
  let rest = bare.replace(/\d+/g, '')
  for (const part of personal) rest = rest.split(part).join('')
  if (personal.length && rest.length < 4 && rest.length < bare.replace(/\d+/g, '').length)
    return 'Avoid using your name or email in your password.'
  return ''
}

const LABELS = ['Too easy to guess', 'Weak', 'Fair', 'Good', 'Strong']

/**
 * A 0-4 estimate with a label and tips, for the meter. Long passphrases score
 * well; easy-to-guess passwords score 0.
 */
export function passwordStrength(password, context = {}) {
  if (typeof password !== 'string' || !password) return { score: 0, label: '', tips: [] }
  if (password.length < 12) {
    return { score: 0, label: LABELS[0], tips: ['Use at least 12 characters.'] }
  }
  if (passwordProblem(password, context)) {
    return { score: 0, label: LABELS[0], tips: [passwordProblem(password, context)] }
  }
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^a-zA-Z0-9]/].filter((re) => re.test(password)).length
  const wordCount = password
    .trim()
    .split(/[\s\-_.]+/)
    .filter((part) => part.length >= 3).length
  let score = password.length >= 20 ? 3 : password.length >= 16 ? 2 : 1
  if (classes >= 3 || wordCount >= 3) score++
  if (new Set(password.toLowerCase()).size < password.length / 3) score--
  score = Math.max(1, Math.min(4, score))
  const tips = []
  if (score < 3) {
    if (password.length < 16) tips.push('Longer is stronger: aim for 16 or more characters.')
    if (wordCount < 3)
      tips.push('Three or four unrelated words are easy to remember and hard to guess.')
  }
  return { score, label: LABELS[score], tips }
}
