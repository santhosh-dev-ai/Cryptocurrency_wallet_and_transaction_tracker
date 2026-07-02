const mongoose = require('mongoose');

const WalletSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  address: {
    type: String,
    required: true,
    trim: true,
    lowercase: true,
    index: true
  },
  encryptedPrivateKey: {
    type: String,
    required: true
  },
  iv: {
    type: String,
    required: true
  },
  authTag: {
    type: String,
    required: true
  },
  balance: {
    type: Number,
    default: 0
  },
  network: {
    type: String,
    required: true,
    enum: ['ethereum', 'polygon', 'solana', 'sepolia'],
    default: 'sepolia'
  },
  label: {
    type: String,
    default: 'Primary Wallet'
  },
  isDefault: {
    type: Boolean,
    default: false
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// Ensure unique wallets per network per user
WalletSchema.index({ userId: 1, address: 1, network: 1 }, { unique: true });

module.exports = mongoose.model('Wallet', WalletSchema);
