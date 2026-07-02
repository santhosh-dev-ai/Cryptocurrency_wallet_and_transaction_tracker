const mongoose = require('mongoose');

const SessionSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  hashedRefreshToken: {
    type: String,
    required: true,
    index: true
  },
  deviceInfo: {
    type: String,
    default: 'Unknown Device'
  },
  browserInfo: {
    type: String,
    default: 'Unknown Browser'
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  expiresAt: {
    type: Date,
    required: true
  }
});

// TTL index to automatically remove expired sessions from MongoDB
SessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('Session', SessionSchema);
