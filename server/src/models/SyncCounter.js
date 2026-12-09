const mongoose = require('mongoose')

/** The last sync sequence number handed out per account (plan task D2). */
const syncCounterSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    seq: { type: Number, default: 0 },
  },
  { bufferCommands: false, versionKey: false },
)

module.exports = mongoose.model('SyncCounter', syncCounterSchema)
