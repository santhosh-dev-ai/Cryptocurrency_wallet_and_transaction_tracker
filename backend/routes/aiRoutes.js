const express = require('express');
const router = express.Router();
const aiService = require('../services/aiService');
const coinGeckoService = require('../services/coinGeckoService');
const Wallet = require('../models/Wallet');
const Transaction = require('../models/Transaction');
const { protect } = require('../middleware/auth');

router.use(protect); // Ensure all AI actions are protected

/**
 * Endpoint for AI Market Intelligence
 */
router.post('/market-intelligence', async (req, res, next) => {
  try {
    const prices = await coinGeckoService.getCoinsData();
    const result = await aiService.generateMarketIntelligence(prices);
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
});

/**
 * Endpoint for AI Trend Forecast (takes coinId)
 */
router.post('/forecast', async (req, res, next) => {
  try {
    const { coinId } = req.body;
    if (!coinId) {
      return res.status(400).json({ success: false, message: 'Coin ID is required.' });
    }

    const history = await coinGeckoService.getCoinHistory(coinId, 30);
    const result = await aiService.generateTrendForecast(coinId, history);
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
});

/**
 * Endpoint for AI Portfolio Advisor
 */
router.post('/portfolio-advisor', async (req, res, next) => {
  try {
    const wallets = await Wallet.find({ userId: req.user.id });
    const prices = await coinGeckoService.getCoinsData();
    const result = await aiService.generatePortfolioAdvice(wallets, prices);
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
});

/**
 * Endpoint for Wallet Risk Scanner
 */
router.post('/risk-scanner', async (req, res, next) => {
  try {
    const { address } = req.body;
    if (!address) {
      return res.status(400).json({ success: false, message: 'Wallet address is required.' });
    }

    const result = await aiService.generateWalletRiskReport(address);
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
});

/**
 * Endpoint for AI Transaction Explanation
 */
router.post('/transaction-explanation', async (req, res, next) => {
  try {
    const { txHash } = req.body;
    if (!txHash) {
      return res.status(400).json({ success: false, message: 'Transaction hash is required.' });
    }

    const tx = await Transaction.findOne({ txHash, userId: req.user.id });
    if (!tx) {
      // Return a simulated mock transaction if the actual record isn't found
      const simulatedTx = {
        amount: 1.5,
        sender: req.user.username + '_wallet',
        receiver: '0x3a2e...f2e',
        gasFee: 0.002,
        status: 'CONFIRMED'
      };
      const result = await aiService.generateTransactionExplanation(simulatedTx);
      return res.status(200).json({ success: true, data: result });
    }

    const result = await aiService.generateTransactionExplanation(tx);
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
});

/**
 * Endpoint for AI News Analysis
 */
router.post('/news-analysis', async (req, res, next) => {
  try {
    const { title, content } = req.body;
    if (!title || !content) {
      return res.status(400).json({ success: false, message: 'Title and content are required.' });
    }

    const result = await aiService.generateNewsAnalysis(title, content);
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
});

/**
 * Endpoint to fetch recent Whale Alerts list
 */
const whaleService = require('../services/whaleService');
router.get('/whale-alerts', async (req, res, next) => {
  try {
    res.status(200).json({ success: true, data: whaleService.getRecentAlerts() });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
