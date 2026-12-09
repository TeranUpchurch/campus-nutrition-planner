const { randomBytes, scrypt, timingSafeEqual } = require('node:crypto')
const { promisify } = require('node:util')

const deriveKey = promisify(scrypt)
const OPTIONS = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }
// Unknown accounts take the same expensive verification path as known accounts.
const DUMMY_HASH = `scrypt:${'00'.repeat(16)}:${'00'.repeat(64)}`

/**
 * Runs at most `concurrency` tasks at once and queues up to `maxQueue` more
 * (AGENT_NOTES issue 63). Each scrypt hash costs about 250 ms CPU and 32-64 MB,
 * so without a cap a burst of logins can starve the whole API of CPU and memory.
 * A full queue fails fast with a 503 instead of waiting without limit.
 */
function createLimiter({ concurrency = 2, maxQueue = 32 } = {}) {
  let active = 0
  const waiting = []
  const release = () => {
    const next = waiting.shift()
    if (next) next()
    else active -= 1
  }
  const run = async (task) => {
    if (active < concurrency) active += 1
    else if (waiting.length >= maxQueue) {
      throw Object.assign(new Error('Password hashing is busy'), {
        statusCode: 503,
        code: 'HASH_BUSY',
      })
    } else await new Promise((resolve) => waiting.push(resolve)) // the slot passes to us
    try {
      return await task()
    } finally {
      release()
    }
  }
  run.stats = () => ({ active, queued: waiting.length })
  return run
}

const hashLimiter = createLimiter()

async function hashPassword(password, { limiter = hashLimiter } = {}) {
  const salt = randomBytes(16).toString('hex')
  const key = await limiter(() => deriveKey(password, salt, 64, OPTIONS))
  return `scrypt:${salt}:${key.toString('hex')}`
}

async function verifyPassword(password, stored = DUMMY_HASH, { limiter = hashLimiter } = {}) {
  const [algorithm, salt, hash] = stored.split(':')
  if (algorithm !== 'scrypt' || !/^[a-f0-9]{32}$/.test(salt) || !/^[a-f0-9]{128}$/.test(hash)) {
    return false
  }
  const key = await limiter(() => deriveKey(password, salt, 64, OPTIONS))
  return timingSafeEqual(key, Buffer.from(hash, 'hex'))
}

module.exports = { createLimiter, hashPassword, verifyPassword }
