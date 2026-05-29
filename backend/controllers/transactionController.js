const Wallet = require('../models/Wallet');
const Transaction = require('../models/Transaction');
const Notification = require('../models/Notification');
const blockchainService = require('../services/blockchainService');
const socketService = require('../services/socketService');
const speakeasy = require('speakeasy');
const User = require('../models/User');
const ActivityLog = require('../models/ActivityLog');
const cryptoService = require('../services/cryptoService');

/**
 * Sync real-time notifications helper
 */
const createNotify = async (userId, msg, type = 'info') => {
  try {
    const notify = await Notification.create({ userId, message: msg, type });
    socketService.emitToUser(userId, 'notification', notify);
  } catch (e) {
    console.error("Failed notification alert creation:", e);
  }
};

/**
 * Execute blockchain transfer of funds
 */
exports.sendTransaction = async (req, res, next) => {
  try {
    const { senderWalletId, recipientAddress, amount, gasSpeed } = req.body;

    if (!senderWalletId || !recipientAddress || !amount) {
      return res.status(400).json({ success: false, message: 'Sender ID, recipient address, and amount are required.' });
    }

    const wallet = await Wallet.findOne({ _id: senderWalletId, userId: req.user.id });
    if (!wallet) {
      return res.status(404).json({ success: false, message: 'Source wallet node not found.' });
    }

    if (wallet.encryptedPrivateKey === 'WATCH_ONLY') {
      return res.status(400).json({ success: false, message: 'Unauthorized. Watch-Only node cannot sign payloads.' });
    }

    // Verify 2FA if active
    const user = await User.findById(req.user.id).select('+twoFactorSecretHex +twoFactorIvHex +twoFactorAuthTagHex');
    if (user && user.twoFactorEnabled) {
      const { twoFactorCode } = req.body;
      if (!twoFactorCode) {
        return res.status(400).json({ success: false, message: 'Google 2FA verification code is required to confirm transactions.' });
      }

      const secret = cryptoService.decrypt(
        user.twoFactorSecretHex,
        user.twoFactorIvHex,
        user.twoFactorAuthTagHex
      );

      const verified = speakeasy.totp.verify({
        secret,
        encoding: 'base32',
        token: twoFactorCode,
        window: 1
      });

      if (!verified) {
        return res.status(400).json({ success: false, message: 'Invalid Google 2FA verification code.' });
      }
    }

    // Call blockchain service
    const txResult = await blockchainService.sendTransaction(
      wallet,
      recipientAddress,
      amount,
      gasSpeed || 'standard'
    );

    // Save transaction records in MongoDB
    const tx = await Transaction.create({
      userId: req.user.id,
      txHash: txResult.txHash,
      sender: wallet.address,
      receiver: recipientAddress.toLowerCase(),
      amount: parseFloat(amount),
      gasFee: txResult.gasFee,
      network: wallet.network,
      status: 'CONFIRMED', // Immediately confirmed on simulator / Sepolia finality
      payload: txResult.payload
    });

    // Notify user of transfer completion
    await createNotify(
      req.user.id,
      `Transaction successful: sent ${amount} ETH to ${recipientAddress.substring(0, 8)}...`,
      'success'
    );

    // Emit live socket event
    socketService.emitToUser(req.user.id, 'transaction_status_change', tx);

    // Write activity log
    await ActivityLog.create({
      userId: req.user.id,
      action: 'Transaction Sent',
      ipAddress: req.ip || req.headers['x-forwarded-for'] || '127.0.0.1',
      userAgent: req.headers['user-agent'] || 'unknown'
    }).catch(err => console.error("Failed to log activity:", err));

    res.status(200).json({
      success: true,
      message: 'Transaction broadcasted successfully.',
      transaction: tx
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Fetch filterable, paginated transaction history logs
 */
exports.getTransactionHistory = async (req, res, next) => {
  try {
    const { network, status, search, page = 1, limit = 10 } = req.query;
    
    // Build query criteria
    const query = { userId: req.user.id };
    
    if (network) {
      query.network = network;
    }
    
    if (status) {
      query.status = status;
    }

    if (search) {
      const searchClean = search.trim().toLowerCase();
      query.$or = [
        { txHash: { $regex: searchClean, $options: 'i' } },
        { sender: { $regex: searchClean, $options: 'i' } },
        { receiver: { $regex: searchClean, $options: 'i' } }
      ];
    }

    const count = await Transaction.countDocuments(query);
    const transactions = await Transaction.find(query)
      .sort({ timestamp: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    res.status(200).json({
      success: true,
      count,
      totalPages: Math.ceil(count / limit),
      currentPage: Number(page),
      transactions
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Fetch current gas fees
 */
exports.getGasEstimates = async (req, res, next) => {
  try {
    const estimates = await blockchainService.estimateGas();
    res.status(200).json({
      success: true,
      estimates
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Expose detailed validator payload execution
 */
exports.getTransactionDetails = async (req, res, next) => {
  try {
    const { txHash } = req.params;
    const tx = await Transaction.findOne({ txHash, userId: req.user.id });
    
    if (!tx) {
      return res.status(404).json({ success: false, message: 'Transaction logs not found.' });
    }

    res.status(200).json({
      success: true,
      transaction: tx
    });
  } catch (error) {
    next(error);
  }
};
