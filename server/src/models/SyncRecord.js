const mongoose = require('mongoose')

/**
 * One synced entry of one account (plan task D2, docs/SYNC_DESIGN.md).
 * `data: null` is a deletion (tombstone), kept 90 days so other devices learn of it.
 */
const syncRecordSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    kind: { type: String, required: true },
    recordId: { type: String, required: true },
    // The entry's date for dated kinds (YYYY-MM-DD), '' otherwise: the 90-day cap.
    day: { type: String, default: '' },
    data: { type: mongoose.Schema.Types.Mixed, default: null },
    // When the student's device made the change (clamped by the server).
    changedAt: { type: Date, required: true },
    // Per-account, increasing: devices pull everything after the last one they saw.
    seq: { type: Number, required: true },
    // Set on deletion; tombstones expire after 90 days.
    deletedAt: { type: Date, default: null },
  },
  { bufferCommands: false, minimize: false, versionKey: false },
)
syncRecordSchema.index({ user: 1, kind: 1, recordId: 1 }, { unique: true })
syncRecordSchema.index({ user: 1, seq: 1 })
syncRecordSchema.index({ user: 1, day: 1 })
syncRecordSchema.index({ deletedAt: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 })

module.exports = mongoose.model('SyncRecord', syncRecordSchema)
