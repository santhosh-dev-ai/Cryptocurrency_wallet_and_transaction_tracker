const mongoose = require('mongoose');

const PortfolioSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true
  },
  holdings: [
    {
      coinId: {
        type: String,
        required: true // CoinGecko API ID, e.g. 'bitcoin', 'ethereum'
      },
      symbol: {
        type: String,
        required: true,
        uppercase: true
      },
      name: {
        type: String,
        required: true
      },
      quantity: {
        type: Number,
        default: 0
      }
    }
  ],
  totalValue: {
    type: Number,
    default: 0
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('Portfolio', PortfolioSchema);
