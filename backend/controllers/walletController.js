const { ethers } = require('ethers');
const Wallet = require('../models/Wallet');
const User = require('../models/User');
const Portfolio = require('../models/Portfolio');
const cryptoService = require('../services/cryptoService');
const blockchainService = require('../services/blockchainService');
const speakeasy = require('speakeasy');

/**
 * Helper to log activity
 */
const logUserActivity = async (userId, action, req) => {
  const ActivityLog = require('../models/ActivityLog');
  await ActivityLog.create({
    userId,
    action,
    ipAddress: req.ip || req.headers['x-forwarded-for'] || '127.0.0.1',
    userAgent: req.headers['user-agent'] || 'unknown'
  }).catch(() => {});
};

/**
 * Generate and create a new secure wallet
 */
exports.createWallet = async (req, res, next) => {
  try {
    const { label, network } = req.body;
    const net = network || 'sepolia';

    // Create random wallet using ethers.js
    const randomWallet = ethers.Wallet.createRandom();
    const address = randomWallet.address;
    const privateKey = randomWallet.privateKey;
    const mnemonic = randomWallet.mnemonic.phrase;

    // Encrypt Private Key
    const encResult = cryptoService.encrypt(privateKey);

    // Save to Database
    const wallet = await Wallet.create({
      userId: req.user.id,
      address,
      encryptedPrivateKey: encResult.encryptedString,
      iv: encResult.iv,
      authTag: encResult.authTag,
      network: net,
      label: label || 'My Secure Vault'
    });

    await logUserActivity(req.user.id, `WALLET_CREATED_${net.toUpperCase()}`, req);

    res.status(201).json({
      success: true,
      message: 'Cryptographic wallet created successfully.',
      wallet: {
        id: wallet._id,
        address: wallet.address,
        network: wallet.network,
        label: wallet.label,
        balance: wallet.balance,
        isDefault: wallet.isDefault
      },
      seedPhrase: mnemonic // ONLY RETURNED ONCE ON CREATION FOR SECURE BACKUP
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Import wallet using raw Private Key or seed phrase
 */
exports.importWallet = async (req, res, next) => {
  try {
    const { label, network, keyOrMnemonic } = req.body;
    const net = network || 'sepolia';

    if (!keyOrMnemonic) {
      return res.status(400).json({ success: false, message: 'Private key or recovery phrase is required.' });
    }

    let derivedWallet = null;
    const cleanInput = keyOrMnemonic.trim();

    try {
      // 1. Try to import as Private Key
      if (cleanInput.startsWith('0x') || cleanInput.length === 64) {
        const pk = cleanInput.startsWith('0x') ? cleanInput : `0x${cleanInput}`;
        derivedWallet = new ethers.Wallet(pk);
      } else {
        // 2. Try as Mnemonic (ethers v6 syntax)
        derivedWallet = ethers.Wallet.fromPhrase(cleanInput);
      }
    } catch (e) {
      return res.status(400).json({
        success: false,
        message: 'Invalid cryptographic key or BIP-39 mnemonic recovery phrase format.'
      });
    }

    const address = derivedWallet.address;
    const privateKey = derivedWallet.privateKey;

    // Check if wallet already registered in user's profile
    const existing = await Wallet.findOne({ userId: req.user.id, address: address.toLowerCase(), network: net });
    if (existing) {
      return res.status(400).json({ success: false, message: 'Wallet address is already imported under this network.' });
    }

    const encResult = cryptoService.encrypt(privateKey);

    const wallet = await Wallet.create({
      userId: req.user.id,
      address,
      encryptedPrivateKey: encResult.encryptedString,
      iv: encResult.iv,
      authTag: encResult.authTag,
      network: net,
      label: label || 'Imported Wallet'
    });

    await logUserActivity(req.user.id, `WALLET_IMPORTED_${net.toUpperCase()}`, req);

    res.status(201).json({
      success: true,
      message: 'Wallet imported successfully.',
      wallet: {
        id: wallet._id,
        address: wallet.address,
        network: wallet.network,
        label: wallet.label,
        balance: wallet.balance,
        isDefault: wallet.isDefault
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Connect wallet address in Watch-Only mode
 */
exports.connectWallet = async (req, res, next) => {
  try {
    const { label, network, address } = req.body;
    const net = network || 'sepolia';

    if (!address || !ethers.isAddress(address)) {
      return res.status(400).json({ success: false, message: 'Please provide a valid Ethereum wallet address.' });
    }

    // Check if already tracking
    const existing = await Wallet.findOne({ userId: req.user.id, address: address.toLowerCase(), network: net });
    if (existing) {
      return res.status(400).json({ success: false, message: 'This wallet address is already tracked.' });
    }

    // Connect wallet in watch mode (we generate a dummy blank encKey indicating watch-only)
    const wallet = await Wallet.create({
      userId: req.user.id,
      address,
      encryptedPrivateKey: 'WATCH_ONLY',
      iv: 'WATCH_ONLY',
      authTag: 'WATCH_ONLY',
      network: net,
      label: label || 'Watch-Only Node'
    });

    await logUserActivity(req.user.id, `WALLET_CONNECTED_${net.toUpperCase()}`, req);

    res.status(201).json({
      success: true,
      message: 'Watch-only wallet connected successfully.',
      wallet: {
        id: wallet._id,
        address: wallet.address,
        network: wallet.network,
        label: wallet.label,
        balance: wallet.balance,
        isDefault: wallet.isDefault,
        isWatchOnly: true
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Fetch all wallets and dynamically sync real-time balances from blockchain service
 */
exports.getWallets = async (req, res, next) => {
  try {
    const wallets = await Wallet.find({ userId: req.user.id });
    
    // Sync balances concurrently
    const syncedWallets = await Promise.all(
      wallets.map(async (wallet) => {
        const balance = await blockchainService.getBalance(wallet.address);
        
        // Save balance cache silently in database
        wallet.balance = balance;
        await wallet.save();

        return {
          id: wallet._id,
          address: wallet.address,
          network: wallet.network,
          label: wallet.label,
          balance: wallet.balance,
          isDefault: wallet.isDefault,
          isWatchOnly: wallet.encryptedPrivateKey === 'WATCH_ONLY'
        };
      })
    );

    res.status(200).json({
      success: true,
      wallets: syncedWallets
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Securely export wallet private key under credentials check
 */
exports.exportWallet = async (req, res, next) => {
  try {
    const { walletId, password, twoFactorCode } = req.body;

    if (!walletId || !password) {
      return res.status(400).json({ success: false, message: 'Wallet identification and access key are required.' });
    }

    // Verify Password
    const user = await User.findById(req.user.id).select('+password +twoFactorSecretHex +twoFactorIvHex +twoFactorAuthTagHex');
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid password. Key export unauthorized.' });
    }

    // Verify 2FA if active
    if (user.twoFactorEnabled) {
      if (!twoFactorCode) {
        return res.status(400).json({ success: false, message: 'Google 2FA verification code is required for key export.' });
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

    const wallet = await Wallet.findOne({ _id: walletId, userId: req.user.id });
    if (!wallet) {
      return res.status(404).json({ success: false, message: 'Wallet node not found.' });
    }

    if (wallet.encryptedPrivateKey === 'WATCH_ONLY') {
      return res.status(400).json({ success: false, message: 'Cannot export key for a Watch-Only node.' });
    }

    // Decrypt Private key
    const privateKey = cryptoService.decrypt(
      wallet.encryptedPrivateKey,
      wallet.iv,
      wallet.authTag
    );

    await logUserActivity(req.user.id, 'Private Key Exported', req);

    res.status(200).json({
      success: true,
      privateKey,
      message: 'Private key successfully decrypted.'
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Rename a wallet label
 */
exports.renameWallet = async (req, res, next) => {
  try {
    const { label } = req.body;
    if (!label) {
      return res.status(400).json({ success: false, message: 'Wallet label is required.' });
    }

    const wallet = await Wallet.findOne({ _id: req.params.id, userId: req.user.id });
    if (!wallet) {
      return res.status(404).json({ success: false, message: 'Wallet node not found.' });
    }

    wallet.label = label;
    await wallet.save();

    res.status(200).json({
      success: true,
      message: 'Wallet renamed successfully.',
      wallet: {
        id: wallet._id,
        address: wallet.address,
        network: wallet.network,
        label: wallet.label,
        balance: wallet.balance,
        isDefault: wallet.isDefault,
        isWatchOnly: wallet.encryptedPrivateKey === 'WATCH_ONLY'
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Set a default wallet
 */
exports.setDefaultWallet = async (req, res, next) => {
  try {
    const wallet = await Wallet.findOne({ _id: req.params.id, userId: req.user.id });
    if (!wallet) {
      return res.status(404).json({ success: false, message: 'Wallet node not found.' });
    }

    // Reset other user wallets for this user to isDefault: false
    await Wallet.updateMany({ userId: req.user.id }, { isDefault: false });

    wallet.isDefault = true;
    await wallet.save();

    res.status(200).json({
      success: true,
      message: 'Wallet set as default successfully.',
      wallet: {
        id: wallet._id,
        address: wallet.address,
        network: wallet.network,
        label: wallet.label,
        balance: wallet.balance,
        isDefault: wallet.isDefault,
        isWatchOnly: wallet.encryptedPrivateKey === 'WATCH_ONLY'
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Delete a connected/watch wallet
 */
exports.deleteWallet = async (req, res, next) => {
  try {
    const wallet = await Wallet.findOneAndDelete({ _id: req.params.id, userId: req.user.id });
    if (!wallet) {
      return res.status(404).json({ success: false, message: 'Wallet node not found.' });
    }

    res.status(200).json({
      success: true,
      message: 'Wallet deleted successfully.'
    });
  } catch (error) {
    next(error);
  }
};
