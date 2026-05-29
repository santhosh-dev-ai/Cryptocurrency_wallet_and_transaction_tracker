const jwt = require('jsonwebtoken');
const speakeasy = require('speakeasy');
const QRCode = require('qrcode');
const User = require('../models/User');
const ActivityLog = require('../models/ActivityLog');
const cryptoService = require('../services/cryptoService');

const JWT_SECRET = process.env.JWT_SECRET || 'supersecretjwtkey123456!';
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || '7f5b3c2a9d8e7b6d5c4b3a2a1d0f9e8d7c6b5a4a3a2a1d0f9e8d7c6b5a4a3a2a';

// Generate Token Utility
const generateTokens = (user) => {
  const token = jwt.sign({ id: user._id, role: user.role }, JWT_SECRET, { expiresIn: '1h' });
  const refreshToken = jwt.sign({ id: user._id }, JWT_REFRESH_SECRET, { expiresIn: '7d' });
  return { token, refreshToken };
};

// Create security activity logs
const logActivity = async (userId, action, req) => {
  try {
    await ActivityLog.create({
      userId,
      action,
      ipAddress: req.ip || req.headers['x-forwarded-for'] || '127.0.0.1',
      userAgent: req.headers['user-agent'] || 'unknown'
    });
  } catch (err) {
    console.error("Failed to write activity log:", err);
  }
};

/**
 * Register fresh user node
 */
exports.register = async (req, res, next) => {
  try {
    const { name, email, password } = req.body;

    // Check if user exists
    const userExists = await User.findOne({ email });
    if (userExists) {
      return res.status(400).json({ success: false, message: 'Email identifier is already registered.' });
    }

    // Create user
    const user = await User.create({ name, email, password });
    await logActivity(user._id, 'ACCOUNT_CREATED', req);

    const { token, refreshToken } = generateTokens(user);

    res.status(201).json({
      success: true,
      message: 'Node initialized successfully.',
      token,
      refreshToken,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        twoFactorEnabled: user.twoFactorEnabled
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Login credentials authentication
 */
exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Identifier and Access Key are required.' });
    }

    const user = await User.findOne({ email }).select('+password +twoFactorSecretHex +twoFactorIvHex +twoFactorAuthTagHex');
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid credentials. Access Denied.' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      await logActivity(user._id, 'LOGIN_FAILED_WRONG_PASSWORD', req);
      return res.status(401).json({ success: false, message: 'Invalid credentials. Access Denied.' });
    }

    await logActivity(user._id, 'CREDENTIALS_VERIFIED', req);

    // If 2FA is active, prompt step 2 verification
    if (user.twoFactorEnabled) {
      const tempToken = jwt.sign({ id: user._id, mfaPending: true }, JWT_SECRET, { expiresIn: '5m' });
      return res.status(200).json({
        success: true,
        mfaRequired: true,
        tempToken,
        message: 'Google 2FA credentials challenge required.'
      });
    }

    const { token, refreshToken } = generateTokens(user);

    // Update last login
    user.lastLogin = Date.now();
    await user.save();
    await logActivity(user._id, 'Login Success', req);

    res.status(200).json({
      success: true,
      token,
      refreshToken,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        twoFactorEnabled: user.twoFactorEnabled
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Handle 2FA verification challenge
 */
exports.verifyMFA = async (req, res, next) => {
  try {
    const { code, tempToken } = req.body;

    if (!code || !tempToken) {
      return res.status(400).json({ success: false, message: 'MFA Code and session token are required.' });
    }

    const decoded = jwt.verify(tempToken, JWT_SECRET);
    if (!decoded.mfaPending) {
      return res.status(401).json({ success: false, message: 'Invalid session token signature.' });
    }

    const user = await User.findById(decoded.id).select('+twoFactorSecretHex +twoFactorIvHex +twoFactorAuthTagHex');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User node not found.' });
    }

    // Decrypt twoFactorSecret
    const secret = cryptoService.decrypt(
      user.twoFactorSecretHex,
      user.twoFactorIvHex,
      user.twoFactorAuthTagHex
    );

    const verified = speakeasy.totp.verify({
      secret,
      encoding: 'base32',
      token: code,
      window: 1 // Allow 30 seconds clock drift
    });

    if (!verified) {
      await logActivity(user._id, 'MFA_CHALLENGE_FAILED', req);
      return res.status(400).json({ success: false, message: 'Invalid 2FA code. Access Denied.' });
    }

    user.lastLogin = Date.now();
    await user.save();
    await logActivity(user._id, 'Login Success', req);

    const { token, refreshToken } = generateTokens(user);

    res.status(200).json({
      success: true,
      token,
      refreshToken,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        twoFactorEnabled: user.twoFactorEnabled
      }
    });
  } catch (error) {
    res.status(401).json({ success: false, message: 'Session token has expired or is invalid.' });
  }
};

/**
 * Enable 2FA Setup
 */
exports.setup2FA = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    
    // Generate TOTP Secret key
    const secret = speakeasy.generateSecret({
      name: `CryptoVault:${user.email}`
    });

    // Encrypt TOTP Secret key
    const cryptoData = cryptoService.encrypt(secret.base32);
    
    user.twoFactorSecretHex = cryptoData.encryptedString;
    user.twoFactorIvHex = cryptoData.iv;
    user.twoFactorAuthTagHex = cryptoData.authTag;
    
    await user.save();

    // Generate QR Code PNG
    const qrCodeUrl = await QRCode.toDataURL(secret.otpauth_url);

    res.status(200).json({
      success: true,
      secret: secret.base32,
      qrCode: qrCodeUrl
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Activate 2FA after validation check
 */
exports.activate2FA = async (req, res, next) => {
  try {
    const { code } = req.body;
    
    const user = await User.findById(req.user.id).select('+twoFactorSecretHex +twoFactorIvHex +twoFactorAuthTagHex');
    
    if (!user.twoFactorSecretHex) {
      return res.status(400).json({ success: false, message: 'Setup Google 2FA first.' });
    }

    const secret = cryptoService.decrypt(
      user.twoFactorSecretHex,
      user.twoFactorIvHex,
      user.twoFactorAuthTagHex
    );

    const verified = speakeasy.totp.verify({
      secret,
      encoding: 'base32',
      token: code,
      window: 1
    });

    if (!verified) {
      return res.status(400).json({ success: false, message: 'Verification failed. Wrong authentication code.' });
    }

    user.twoFactorEnabled = true;
    await user.save();
    await logActivity(user._id, '2FA Enabled', req);

    res.status(200).json({
      success: true,
      message: 'MFA successfully activated on account node.'
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Disable 2FA
 */
exports.disable2FA = async (req, res, next) => {
  try {
    const { code } = req.body;

    const user = await User.findById(req.user.id).select('+twoFactorSecretHex +twoFactorIvHex +twoFactorAuthTagHex');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    if (user.twoFactorEnabled) {
      if (!code) {
        return res.status(400).json({ success: false, message: 'Google 2FA code is required to disable 2FA.' });
      }

      const secret = cryptoService.decrypt(
        user.twoFactorSecretHex,
        user.twoFactorIvHex,
        user.twoFactorAuthTagHex
      );

      const verified = speakeasy.totp.verify({
        secret,
        encoding: 'base32',
        token: code,
        window: 1
      });

      if (!verified) {
        return res.status(400).json({ success: false, message: 'Invalid 2FA code. Disable aborted.' });
      }
    }

    user.twoFactorEnabled = false;
    user.twoFactorSecretHex = undefined;
    user.twoFactorIvHex = undefined;
    user.twoFactorAuthTagHex = undefined;
    await user.save();

    await logActivity(user._id, '2FA Disabled', req);

    res.status(200).json({
      success: true,
      message: 'MFA security protocol disabled.'
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Fetch logs
 */
exports.getActivityLogs = async (req, res, next) => {
  try {
    const logs = await ActivityLog.find({ userId: req.user.id }).sort({ timestamp: -1 }).limit(30);
    res.status(200).json({
      success: true,
      logs
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Fetch logged user profile
 */
exports.getProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    res.status(200).json({
      success: true,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        profileImage: user.profileImage,
        twoFactorEnabled: user.twoFactorEnabled,
        createdAt: user.createdAt,
        lastLogin: user.lastLogin
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Refresh expired JWT Access token
 */
exports.refreshToken = async (req, res, next) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) {
      return res.status(401).json({ success: false, message: 'Refresh token credentials are required.' });
    }

    const decoded = jwt.verify(refreshToken, JWT_REFRESH_SECRET);
    const user = await User.findById(decoded.id);

    if (!user) {
      return res.status(404).json({ success: false, message: 'Account session expired.' });
    }

    const tokens = generateTokens(user);

    res.status(200).json({
      success: true,
      token: tokens.token,
      refreshToken: tokens.refreshToken
    });
  } catch (error) {
    res.status(401).json({ success: false, message: 'Invalid or expired refresh token.' });
  }
};

/**
 * Change master password
 */
exports.changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword, twoFactorCode } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ success: false, message: 'Current password and new password are required.' });
    }

    const user = await User.findById(req.user.id).select('+password +twoFactorSecretHex +twoFactorIvHex +twoFactorAuthTagHex');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      return res.status(400).json({ success: false, message: 'Incorrect current password.' });
    }

    // Verify 2FA if active
    if (user.twoFactorEnabled) {
      if (!twoFactorCode) {
        return res.status(400).json({ success: false, message: 'Google 2FA code is required to change password.' });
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
        return res.status(400).json({ success: false, message: 'Invalid Google 2FA code. Password change aborted.' });
      }
    }

    // Set new password (pre-save hook will hash it)
    user.password = newPassword;
    await user.save();

    await logActivity(user._id, 'Password Changed', req);

    res.status(200).json({
      success: true,
      message: 'Master Access password updated successfully.'
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Recover account / Reset password using BIP-39 mnemonic seed
 */
exports.recoverAccount = async (req, res, next) => {
  try {
    const { mnemonic, newPassword, twoFactorCode } = req.body;

    if (!mnemonic || !newPassword) {
      return res.status(400).json({ success: false, message: 'Recovery phrase and new password are required.' });
    }

    const cleanMnemonic = mnemonic.trim().toLowerCase();
    
    // Derived wallet address using ethers v6 Wallet.fromPhrase
    let derivedWallet;
    try {
      const { ethers } = require('ethers');
      derivedWallet = ethers.Wallet.fromPhrase(cleanMnemonic);
    } catch (e) {
      return res.status(400).json({ success: false, message: 'Invalid BIP-39 mnemonic recovery phrase format.' });
    }

    const derivedAddress = derivedWallet.address;
    
    // Find the wallet by its address in the DB
    const Wallet = require('../models/Wallet');
    const wallet = await Wallet.findOne({ address: { $regex: new RegExp('^' + derivedAddress + '$', 'i') } });

    if (!wallet) {
      return res.status(404).json({ success: false, message: 'This recovery phrase is not associated with any active account node.' });
    }

    // Find the owner user
    const user = await User.findById(wallet.userId).select('+password +twoFactorSecretHex +twoFactorIvHex +twoFactorAuthTagHex');
    if (!user) {
      return res.status(404).json({ success: false, message: 'Owner account node not found for this recovery phrase.' });
    }

    // Handle 2FA check
    if (user.twoFactorEnabled) {
      if (!twoFactorCode) {
        return res.status(200).json({
          success: true,
          twoFactorRequired: true,
          message: 'Google 2FA security verification code is required to finalize recovery.'
        });
      }

      // Verify TOTP Code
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
        return res.status(400).json({ success: false, message: 'Invalid 2FA verification code. Recovery aborted.' });
      }
    }

    // Update password
    user.password = newPassword;
    await user.save();

    await logActivity(user._id, 'PASSWORD_RECOVERED_BY_SEED', req);

    res.status(200).json({
      success: true,
      message: 'Master access password reset successfully. You can now log in using your new credentials.'
    });
  } catch (error) {
    next(error);
  }
};

