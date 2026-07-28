const { ethers, Mnemonic, HDNodeWallet } = require('ethers');
const crypto = require('crypto');
const Wallet = require('../models/Wallet');
const User = require('../models/User');
const Portfolio = require('../models/Portfolio');
const cryptoService = require('../services/cryptoService');
const blockchainService = require('../services/blockchainService');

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

    // 1. Generate Mnemonic
    const entropy = crypto.randomBytes(16);
    const phrase = Mnemonic.entropyToPhrase(entropy);

    // 2. Derive HD Node Wallet (BIP39/BIP44 default path m/44'/60'/0'/0/0)
    const hdNode = HDNodeWallet.fromPhrase(phrase);
    const address = hdNode.address.toLowerCase();
    const privateKey = hdNode.privateKey;
    const publicKey = hdNode.publicKey;

    // 3. Encrypt Private Key
    const encResult = cryptoService.encrypt(privateKey);

    // 4. Create Recovery Fingerprint (SHA-256 of normalized phrase)
    const recoveryFingerprint = crypto.createHash('sha256').update(phrase.trim().toLowerCase()).digest('hex');

    // 5. Save to Database
    const wallet = await Wallet.create({
      userId: req.user.id,
      address,
      encryptedPrivateKey: encResult.encryptedString,
      iv: encResult.iv,
      authTag: encResult.authTag,
      publicKey,
      recoveryFingerprint,
      walletType: 'generated',
      status: 'active', // Active immediately since user is already authenticated & verified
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
      seedPhrase: phrase // Returned only once on generation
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
    let isMnemonic = false;

    // Check if mnemonic word count is valid
    const words = cleanInput.split(/\s+/);
    if (words.length > 1) {
      isMnemonic = true;
      if (words.length !== 12 && words.length !== 15 && words.length !== 18 && words.length !== 21 && words.length !== 24) {
        return res.status(400).json({ success: false, message: 'Mnemonic recovery phrase must contain 12, 15, 18, 21, or 24 words.' });
      }
      if (!Mnemonic.isValidMnemonic(cleanInput)) {
        return res.status(400).json({ success: false, message: 'Invalid BIP39 mnemonic recovery phrase checksum.' });
      }
    }

    try {
      if (isMnemonic) {
        // Derive wallet from seed phrase (BIP39/BIP44)
        derivedWallet = HDNodeWallet.fromPhrase(cleanInput);
      } else {
        // Try importing as private key
        const pk = cleanInput.startsWith('0x') ? cleanInput : `0x${cleanInput}`;
        derivedWallet = new ethers.Wallet(pk);
      }
    } catch (e) {
      return res.status(400).json({
        success: false,
        message: 'Invalid cryptographic key or BIP-39 mnemonic recovery phrase format.'
      });
    }

    const address = derivedWallet.address.toLowerCase();
    const privateKey = derivedWallet.privateKey;
    const publicKey = derivedWallet.publicKey;

    // Generate recovery fingerprint if mnemonic
    let recoveryFingerprint = undefined;
    if (isMnemonic) {
      recoveryFingerprint = crypto.createHash('sha256').update(cleanInput.toLowerCase()).digest('hex');
    }

    // Check if wallet already registered in user's profile
    const existing = await Wallet.findOne({ userId: req.user.id, address, network: net });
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
      publicKey,
      recoveryFingerprint,
      walletType: isMnemonic ? 'imported' : 'imported',
      status: 'active',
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

    const addressLower = address.toLowerCase();

    // Check if already tracking
    const existing = await Wallet.findOne({ userId: req.user.id, address: addressLower, network: net });
    if (existing) {
      return res.status(400).json({ success: false, message: 'This wallet address is already tracked.' });
    }

    // Connect wallet in watch mode (we generate dummy details indicating watch-only)
    const wallet = await Wallet.create({
      userId: req.user.id,
      address: addressLower,
      encryptedPrivateKey: 'WATCH_ONLY',
      iv: 'WATCH_ONLY',
      authTag: 'WATCH_ONLY',
      publicKey: 'WATCH_ONLY',
      walletType: 'watch-only',
      status: 'active',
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
        let balance = wallet.balance;
        let balanceStatus = 'synced';
        let balanceError = null;

        try {
          balance = await blockchainService.getBalance(wallet.address);
          wallet.balance = balance;
          await wallet.save();
        } catch (err) {
          console.error(`Failed to sync balance for wallet ${wallet.address}:`, err.message);
          balanceStatus = 'offline';
          balanceError = 'Live data unavailable: RPC connection offline';
        }

        return {
          id: wallet._id,
          address: wallet.address,
          network: wallet.network,
          label: wallet.label,
          balance: balance,
          balanceStatus,
          balanceError,
          isDefault: wallet.isDefault,
          isWatchOnly: wallet.walletType === 'watch-only',
          createdAt: wallet.createdAt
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
    const { walletId, password } = req.body;

    if (!walletId || !password) {
      return res.status(400).json({ success: false, message: 'Wallet identification and access key are required.' });
    }

    // Verify Password
    const user = await User.findById(req.user.id).select('+password');
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid password. Key export unauthorized.' });
    }

    const wallet = await Wallet.findOne({ _id: walletId, userId: req.user.id });
    if (!wallet) {
      return res.status(404).json({ success: false, message: 'Wallet node not found.' });
    }

    if (wallet.walletType === 'watch-only' || wallet.encryptedPrivateKey === 'WATCH_ONLY') {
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
    if (!label || typeof label !== 'string' || label.trim().length === 0 || label.trim().length > 30) {
      return res.status(400).json({ success: false, message: 'Wallet label must be between 1 and 30 characters.' });
    }

    const wallet = await Wallet.findOne({ _id: req.params.id, userId: req.user.id });
    if (!wallet) {
      return res.status(404).json({ success: false, message: 'Wallet node not found.' });
    }

    wallet.label = label.trim();
    await wallet.save();

    await logUserActivity(req.user.id, 'Wallet Renamed', req);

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
        isWatchOnly: wallet.walletType === 'watch-only'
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

    // Reset other user wallets to isDefault: false
    await Wallet.updateMany({ userId: req.user.id }, { isDefault: false });

    wallet.isDefault = true;
    await wallet.save();

    await logUserActivity(req.user.id, 'Primary Wallet Changed', req);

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
        isWatchOnly: wallet.walletType === 'watch-only'
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Delete a wallet with password check
 */
exports.deleteWallet = async (req, res, next) => {
  try {
    const { password } = req.body;

    if (!password) {
      return res.status(400).json({ success: false, message: 'Access password verification is required.' });
    }

    // Verify Password
    const user = await User.findById(req.user.id).select('+password');
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid password. Deletion unauthorized.' });
    }

    const wallet = await Wallet.findOne({ _id: req.params.id, userId: req.user.id });
    if (!wallet) {
      return res.status(404).json({ success: false, message: 'Wallet node not found.' });
    }

    // Deletion Rules: Prevent deleting last remaining wallet
    const allWallets = await Wallet.find({ userId: req.user.id });
    if (allWallets.length <= 1) {
      return res.status(400).json({ success: false, message: 'Cannot delete the last remaining wallet. CryptoVault requires at least one active wallet.' });
    }

    await Wallet.deleteOne({ _id: req.params.id });

    // Assign another wallet as default if deleted wallet was primary
    if (wallet.isDefault) {
      const remaining = await Wallet.findOne({ userId: req.user.id });
      if (remaining) {
        remaining.isDefault = true;
        await remaining.save();
      }
    }

    await logUserActivity(req.user.id, 'Wallet Deleted', req);

    res.status(200).json({
      success: true,
      message: 'Wallet successfully deleted.'
    });
  } catch (error) {
    next(error);
  }
};
