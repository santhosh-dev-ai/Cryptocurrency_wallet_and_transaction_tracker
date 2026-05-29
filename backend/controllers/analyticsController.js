const Transaction = require('../models/Transaction');
const Wallet = require('../models/Wallet');
const blockchainService = require('../services/blockchainService');

/**
 * Compile wallet analytics (total txs, gas spent, avg sizing)
 */
exports.getWalletAnalytics = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const transactions = await Transaction.find({ userId });
    const wallets = await Wallet.find({ userId });

    const totalTx = transactions.length;
    let gasSpent = 0;
    let totalVolume = 0;
    let incomingTx = 0;
    let outgoingTx = 0;

    const walletAddresses = wallets.map(w => w.address.toLowerCase());

    transactions.forEach(tx => {
      gasSpent += tx.gasFee;
      totalVolume += tx.amount;
      
      if (walletAddresses.includes(tx.receiver.toLowerCase())) {
        incomingTx++;
      } else {
        outgoingTx++;
      }
    });

    res.status(200).json({
      success: true,
      analytics: {
        totalTransactions: totalTx,
        incomingTransactions: incomingTx,
        outgoingTransactions: outgoingTx,
        gasFeesSpentETH: parseFloat(gasSpent.toFixed(6)),
        averageTransactionSizeETH: totalTx > 0 ? parseFloat((totalVolume / totalTx).toFixed(4)) : 0,
        volumeETH: parseFloat(totalVolume.toFixed(4))
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get real-time Sepolia blocks & gas tracker logs
 */
exports.getNetworkAnalytics = async (req, res, next) => {
  try {
    const blocks = blockchainService.getLatestBlocks(8);
    const gasEstimates = await blockchainService.estimateGas();

    res.status(200).json({
      success: true,
      blocks,
      gasEstimates
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Fetch simulated smart money/whale alert monitors
 */
exports.getWhaleAlerts = async (req, res, next) => {
  try {
    const alerts = blockchainService.getWhaleTransactions(8);
    res.status(200).json({
      success: true,
      alerts
    });
  } catch (error) {
    next(error);
  }
};
