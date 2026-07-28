const mongoose = require('mongoose');

const TransactionSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  txHash: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  sender: {
    type: String,
    required: true,
    lowercase: true
  },
  receiver: {
    type: String,
    required: true,
    lowercase: true
  },
  amount: {
    type: Number,
    required: true
  },
  gasFee: {
    type: Number,
    required: true
  },
  network: {
    type: String,
    required: true,
    enum: ['ethereum', 'polygon', 'solana', 'sepolia'],
    default: 'sepolia'
  },
  status: {
    type: String,
    enum: ['PENDING', 'CONFIRMED', 'FAILED'],
    default: 'PENDING'
  },
  payload: {
    type: String,
    default: '{}'
  }
}, {
  timestamps: true
});

TransactionSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model('Transaction', TransactionSchema);
