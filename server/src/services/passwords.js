const { randomBytes, scrypt, timingSafeEqual } = require('node:crypto')
const { promisify } = require('node:util')

const deriveKey = promisify(scrypt)
const OPTIONS = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }
// Unknown accounts take the same expensive verification path as known accounts.
const DUMMY_HASH = `scrypt:${'00'.repeat(16)}:${'00'.repeat(64)}`

async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex')
  const key = await deriveKey(password, salt, 64, OPTIONS)
  return `scrypt:${salt}:${key.toString('hex')}`
}

async function verifyPassword(password, stored = DUMMY_HASH) {
  const [algorithm, salt, hash] = stored.split(':')
  if (algorithm !== 'scrypt' || !/^[a-f0-9]{32}$/.test(salt) || !/^[a-f0-9]{128}$/.test(hash)) {
    return false
  }
  const key = await deriveKey(password, salt, 64, OPTIONS)
  return timingSafeEqual(key, Buffer.from(hash, 'hex'))
}

module.exports = { hashPassword, verifyPassword }
