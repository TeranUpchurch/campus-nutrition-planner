const mongoose = require('mongoose')
const User = require('../models/User')
const Session = require('../models/Session')

const authStore = {
  async ready() {
    if (mongoose.connection.readyState !== 1) {
      throw Object.assign(
        new Error('Accounts are temporarily unavailable. Please try again soon.'),
        {
          statusCode: 503,
        },
      )
    }
    // Wait for the unique email index before accepting registrations, including after startup.
    await Promise.all([User.init(), Session.init()])
  },
  createUser: (data) => User.create(data),
  findUserByEmail: (email) => User.findOne({ email }).select('+passwordHash'),
  createSession: (data) => Session.create(data),
  deleteSession: (tokenHash) => Session.deleteOne({ tokenHash }),
  async findSession(tokenHash) {
    // TTL cleanup is asynchronous; reject expired sessions immediately.
    const session = await Session.findOne({ tokenHash, expiresAt: { $gt: new Date() } }).populate(
      'user',
    )
    return session?.user ? session : null
  },
}

module.exports = authStore
