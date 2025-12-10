
const mongoose = require('mongoose');

const urlSchema = new mongoose.Schema(
  {
    shortCode: {
      type: String,
      required: true,
      unique: true,
      index: true       // very important for fast lookup
    },
    longUrl: {
      type: String,
      required: true
    },
    clicks: {
      type: Number,
      default: 0
    },
    expiresAt: {
      type: Date,
      default: null
    }
  },
  { timestamps: true }
);

// Optional TTL index on expiresAt (Mongo automatically deletes expired docs)
if (!urlSchema.indexes().some(i => i[0].hasOwnProperty('expiresAt'))) {
  urlSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0, sparse: true });
}

module.exports = mongoose.model('Url', urlSchema);
