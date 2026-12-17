const mongoose = require('mongoose')
const User = require('../models/User')
const Session = require('../models/Session')
const SyncRecord = require('../models/SyncRecord')
const SyncCounter = require('../models/SyncCounter')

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
  // Account session controls.
  findUserById: (id) => User.findById(id).select('+passwordHash'),
  updatePasswordHash: (id, passwordHash) => User.updateOne({ _id: id }, { $set: { passwordHash } }),
  /** Ends every session of the user, except the one with `keepTokenHash` if given. */
  deleteUserSessions: (userId, keepTokenHash) =>
    Session.deleteMany(
      keepTokenHash ? { user: userId, tokenHash: { $ne: keepTokenHash } } : { user: userId },
    ),
  /** Keeps the user's `keep` newest sessions and ends the rest. */
  async trimUserSessions(userId, keep) {
    const old = await Session.find({ user: userId })
      .sort({ createdAt: -1, _id: -1 })
      .skip(keep)
      .select('_id')
      .lean()
    if (old.length) await Session.deleteMany({ _id: { $in: old.map((session) => session._id) } })
  },
  /**
   * Deletes the account and everything stored for it: synced entries, the
   * change counter and every session. The user goes last, so a failure part
   * way leaves an account the student can sign in to and delete again.
   */
  async deleteAccount(userId) {
    await SyncRecord.deleteMany({ user: userId })
    await SyncCounter.deleteMany({ user: userId })
    await Session.deleteMany({ user: userId })
    await User.deleteOne({ _id: userId })
    // Another device's sync push may have written entries between the first sweep
    // and the user going; sweep again so nothing outlives the account.
    await SyncRecord.deleteMany({ user: userId })
    await SyncCounter.deleteMany({ user: userId })
  },
  async findSession(tokenHash) {
    // TTL cleanup is asynchronous; reject expired sessions immediately.
    const session = await Session.findOne({ tokenHash, expiresAt: { $gt: new Date() } }).populate(
      'user',
    )
    return session?.user ? session : null
  },
}

module.exports = authStore
