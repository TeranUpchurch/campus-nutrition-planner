const mongoose = require('mongoose')
const SyncRecord = require('../models/SyncRecord')
const SyncCounter = require('../models/SyncCounter')
const User = require('../models/User')

const PUBLIC_FIELDS = 'kind recordId data changedAt seq -_id'

/**
 * MongoDB storage for device sync. Routes take the store as an
 * option so tests can use an in-memory one with the same methods.
 */
const syncStore = {
  async ready() {
    if (mongoose.connection.readyState !== 1) {
      throw Object.assign(new Error('Sync is temporarily unavailable. Please try again soon.'), {
        statusCode: 503,
      })
    }
    await Promise.all([SyncRecord.init(), SyncCounter.init()])
  },
  async nextSeq(userId) {
    const counter = await SyncCounter.findOneAndUpdate(
      { user: userId },
      { $inc: { seq: 1 } },
      { upsert: true, returnDocument: 'after' },
    )
    return counter.seq
  },
  currentSeq: async (userId) => (await SyncCounter.findOne({ user: userId }).lean())?.seq ?? 0,
  find: (userId, kind, recordId) =>
    SyncRecord.findOne({ user: userId, kind, recordId }).select(PUBLIC_FIELDS).lean(),
  countLive: (userId) => SyncRecord.countDocuments({ user: userId, data: { $ne: null } }),
  /**
   * Stores the record only if nothing newer is stored, in one atomic step: the
   * filter matches an older record or none, and a newer one makes the upsert
   * hit the unique index. Returns true when stored.
   */
  async putIfNewer(userId, record) {
    try {
      await SyncRecord.updateOne(
        {
          user: userId,
          kind: record.kind,
          recordId: record.recordId,
          changedAt: { $lt: record.changedAt },
        },
        {
          $set: {
            day: record.day,
            data: record.data,
            changedAt: record.changedAt,
            seq: record.seq,
            deletedAt: record.data === null ? new Date() : null,
          },
        },
        { upsert: true },
      )
      return true
    } catch (error) {
      if (error?.code === 11000) return false
      throw error
    }
  },
  listAfter: (userId, after, limit) =>
    SyncRecord.find({ user: userId, seq: { $gt: after } })
      .sort({ seq: 1 })
      .limit(limit)
      .select(PUBLIC_FIELDS)
      .lean(),
  pruneBefore: (userId, day) => SyncRecord.deleteMany({ user: userId, day: { $gt: '', $lt: day } }),
  async deleteAll(userId) {
    // The change counter is kept, so other devices' cursors stay valid.
    await SyncRecord.deleteMany({ user: userId })
  },
  accountExists: async (userId) => Boolean(await User.exists({ _id: userId })),
  /** Removes the records and the change counter of an account that no longer exists. */
  async deleteAccountData(userId) {
    await SyncRecord.deleteMany({ user: userId })
    await SyncCounter.deleteMany({ user: userId })
  },
}

module.exports = syncStore
