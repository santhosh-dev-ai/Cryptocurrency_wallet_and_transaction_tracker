const jwt = require('jsonwebtoken');
const speakeasy = require('speakeasy');
const QRCode = require('qrcode');
const crypto = require('crypto');
const bcrypt = require('bcrypt');
const { ethers, Mnemonic, HDNodeWallet } = require('ethers');

const User = require('../models/User');
const Wallet = require('../models/Wallet');
const Session = require('../models/Session');
const ActivityLog = require('../models/ActivityLog');
const cryptoService = require('../services/cryptoService');
const emailService = require('../services/emailService');

const JWT_SECRET = process.env.JWT_SECRET || 'supersecretjwtkey123456!';

// Helper to parse User-Agent for device and browser information
const parseUserAgent = (userAgentString) => {
  let browser = 'Unknown Browser';
  let device = 'Unknown Device';

  if (!userAgentString) return { browser, device };

  const ua = userAgentString.toLowerCase();

  // Browser detection
  if (ua.includes('firefox')) {
    browser = 'Mozilla Firefox';
  } else if (ua.includes('chrome') && !ua.includes('chromium') && !ua.includes('edg')) {
    browser = 'Google Chrome';
  } else if (ua.includes('safari') && !ua.includes('chrome') && !ua.includes('chromium')) {
    browser = 'Apple Safari';
  } else if (ua.includes('edg')) {
    browser = 'Microsoft Edge';
  } else if (ua.includes('opera') || ua.includes('opr')) {
    browser = 'Opera';
  }

  // Device/OS/Platform detection
  if (ua.includes('windows')) {
    device = 'Windows PC';
  } else if (ua.includes('macintosh') || ua.includes('mac os x')) {
    device = 'macOS';
  } else if (ua.includes('linux')) {
    device = 'Linux';
  } else if (ua.includes('iphone') || ua.includes('ipad')) {
    device = 'iOS Device';
  } else if (ua.includes('android')) {
    device = 'Android Device';
  }

  return { browser, device };
};

// Create a secure refresh session, save in database and return tokens
const createSession = async (user, req, res, rememberMe = false) => {
  const plainRefreshToken = crypto.randomBytes(40).toString('hex');
  const hashedRefreshToken = crypto.createHash('sha256').update(plainRefreshToken).digest('hex');

  const { browser, device } = parseUserAgent(req.headers['user-agent']);
  
  // Set session expiration: 7 days if rememberMe, otherwise 1 day in DB (but cookie deletes on browser close)
  const duration = rememberMe ? 7 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
  const expiresAt = new Date(Date.now() + duration);

  // Save the refresh session in MongoDB
  await Session.create({
    userId: user._id,
    hashedRefreshToken,
    deviceInfo: device,
    browserInfo: browser,
    expiresAt
  });

  const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict'
  };

  if (rememberMe) {
    cookieOptions.maxAge = duration;
  }

  // Store refresh token in secure cookie
  res.cookie('refreshToken', plainRefreshToken, cookieOptions);

  // Short-lived Access Token (15 minutes)
  const token = jwt.sign({ id: user._id, role: user.role }, JWT_SECRET, { expiresIn: '15m' });

  return { token, refreshToken: plainRefreshToken };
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

// Password complexity validator
const validatePasswordStrength = (password) => {
  if (password.length < 8) return false;
  const hasUppercase = /[A-Z]/.test(password);
  const hasLowercase = /[a-z]/.test(password);
  const hasDigit = /[0-9]/.test(password);
  const hasSpecial = /[^A-Za-z0-9]/.test(password);
  return hasUppercase && hasLowercase && hasDigit && hasSpecial;
};

// Username validator
const validateUsername = (name) => {
  return /^[a-zA-Z0-9 _-]+$/.test(name) && name.length >= 3 && name.length <= 50;
};

/**
 * Generate Mnemonic Phrase (BIP39 standard)
 */
exports.generateMnemonic = async (req, res, next) => {
  try {
    const entropy = crypto.randomBytes(16); // 128 bits entropy = 12 words mnemonic
    const phrase = Mnemonic.entropyToPhrase(entropy);
    res.status(200).json({ success: true, mnemonic: phrase });
  } catch (error) {
    next(error);
  }
};

/**
 * Register fresh user node with email verification and rollback safety
 */
exports.register = async (req, res, next) => {
  let createdUser = null;
  let createdWallet = null;
  try {
    const { name, email, password, mnemonic } = req.body;

    if (!name || !email || !password || !mnemonic) {
      return res.status(400).json({ success: false, message: 'All registration parameters are required.' });
    }

    if (!validateUsername(name)) {
      return res.status(400).json({ success: false, message: 'Name can only contain alphanumeric characters, spaces, hyphens, and underscores (3-50 chars).' });
    }

    if (!validatePasswordStrength(password)) {
      return res.status(400).json({ success: false, message: 'Password must be at least 8 characters long and contain uppercase, lowercase, digit, and special characters.' });
    }

    // Validate mnemonic checksum
    if (!Mnemonic.isValidMnemonic(mnemonic.trim())) {
      return res.status(400).json({ success: false, message: 'Invalid BIP39 mnemonic recovery phrase checksum.' });
    }

    const emailLower = email.toLowerCase();

    // Check if user exists
    const userExists = await User.findOne({ email: emailLower });
    if (userExists) {
      return res.status(400).json({ success: false, message: 'Email identifier is already registered.' });
    }

    // Derive wallet information to verify it's not a duplicate
    const hdNode = HDNodeWallet.fromPhrase(mnemonic.trim());
    const address = hdNode.address.toLowerCase();
    const privateKey = hdNode.privateKey;
    const publicKey = hdNode.publicKey;

    // Create fingerprint of recovery phrase (SHA-256)
    const recoveryFingerprint = crypto.createHash('sha256').update(mnemonic.trim().toLowerCase()).digest('hex');

    // Reject duplicate wallet addresses or duplicate fingerprints
    const walletExists = await Wallet.findOne({
      $or: [
        { address },
        { recoveryFingerprint }
      ]
    });
    if (walletExists) {
      return res.status(400).json({ success: false, message: 'Wallet recovery phrase or derived address is already imported/registered.' });
    }

    const verificationToken = crypto.randomBytes(32).toString('hex');
    const salt = await bcrypt.genSalt(10);
    const recoveryMnemonicHash = await bcrypt.hash(mnemonic.trim().toLowerCase(), salt);

    // Generate 2FA TOTP secret immediately on signup
    const secret = speakeasy.generateSecret({
      name: `CryptoVault:${emailLower}`
    });
    const cryptoData = cryptoService.encrypt(secret.base32);

    // Create user (unverified, inactive 2FA but secret generated)
    createdUser = await User.create({
      name,
      email: emailLower,
      password,
      recoveryMnemonicHash,
      isEmailVerified: false,
      emailVerificationToken: verificationToken,
      twoFactorEnabled: false,
      twoFactorSecretHex: cryptoData.encryptedString,
      twoFactorIvHex: cryptoData.iv,
      twoFactorAuthTagHex: cryptoData.authTag
    });

    // Encrypt private key using GCM
    const encResult = cryptoService.encrypt(privateKey);

    // Create wallet record (inactive status)
    createdWallet = await Wallet.create({
      userId: createdUser._id,
      address,
      encryptedPrivateKey: encResult.encryptedString,
      iv: encResult.iv,
      authTag: encResult.authTag,
      publicKey,
      recoveryFingerprint,
      walletType: 'generated',
      status: 'inactive',
      isDefault: true,
      label: 'My Primary Ledger'
    });

    // Dispatch verification email
    const verificationLink = `${req.protocol}://${req.get('host')}/api/auth/verify-email/${verificationToken}`;
    const emailHtml = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Verify Your Email Node</title>
</head>
<body style="background-color: #0b0f12; color: #e5e2e1; font-family: sans-serif; padding: 20px;">
  <div style="max-width: 500px; margin: 0 auto; background-color: #111518; border: 1px solid #1f272a; border-radius: 12px; padding: 30px;">
    <h2 style="color: #00f5ff; border-bottom: 1px solid #1f272a; padding-bottom: 15px; text-align: center;">Verify Your CryptoVault Account</h2>
    <p>Hello ${name},</p>
    <p>Welcome to CryptoVault. Please verify your email identifier to activate your secure wallet infrastructure.</p>
    <div style="text-align: center; margin: 30px 0;">
      <a href="${verificationLink}" style="background-color: #00f5ff; color: #0b0f12; padding: 12px 24px; border-radius: 8px; font-weight: bold; text-decoration: none; display: inline-block;">Activate Account & Wallet</a>
    </div>
    <p style="font-size: 11px; color: #849495; text-align: center;">If you did not initiate this node setup, please ignore this transmission.</p>
  </div>
</body>
</html>`;

    try {
      await emailService.sendEmail({
        to: createdUser.email,
        subject: 'CryptoVault • Verify Email Protocol',
        html: emailHtml
      });
    } catch (emailErr) {
      console.warn("\n========================================================");
      console.warn("DEVELOPMENT MODE: Email sending failed or is not configured.");
      console.warn("Use the following link to verify your account:");
      console.warn(verificationLink);
      console.warn("========================================================\n");
      if (process.env.NODE_ENV === 'production') {
        throw emailErr;
      }
    }

    await logActivity(createdUser._id, 'ACCOUNT_REGISTERED_PENDING_VERIFICATION', req);

    res.status(201).json({
      success: true,
      message: 'Registration successful. Verification email dispatched to node endpoint.',
      user: {
        id: createdUser._id,
        name: createdUser.name,
        email: createdUser.email,
        isEmailVerified: false
      }
    });
  } catch (error) {
    // Perform manual rollback to ensure database consistency
    if (createdWallet) {
      await Wallet.deleteOne({ _id: createdWallet._id }).catch(() => {});
    }
    if (createdUser) {
      await User.deleteOne({ _id: createdUser._id }).catch(() => {});
    }
    next(error);
  }
};

/**
 * Verify Email and activate account/wallet
 */
exports.verifyEmail = async (req, res, next) => {
  try {
    const { token } = req.params;

    if (!token) {
      return res.status(400).json({ success: false, message: 'Verification token is required.' });
    }

    const user = await User.findOne({ emailVerificationToken: token });
    if (!user) {
      return res.status(400).json({ success: false, message: 'Invalid or expired email verification token.' });
    }

    user.isEmailVerified = true;
    user.emailVerificationToken = undefined;
    await user.save();

    // Activate all inactive wallets for the user
    await Wallet.updateMany({ userId: user._id, status: 'inactive' }, { status: 'active' });

    await logActivity(user._id, 'EMAIL_VERIFIED_SUCCESSFULLY', req);

    // Render a premium success feedback page or redirect. Since it's an API, we send JSON.
    res.send(`
      <div style="background-color: #0b0f12; color: #e5e2e1; font-family: monospace; display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100vh; text-align: center;">
        <h1 style="color: #00f5ff;">✓ VERIFICATION PROTOCOL COMPLETE</h1>
        <p style="color: #849495;">Your CryptoVault account has been activated. You may now login via the dashboard client.</p>
        <a href="http://localhost:5173/login" style="margin-top: 20px; color: #00f5ff; text-decoration: none; border: 1px solid #00f5ff; padding: 10px 20px; border-radius: 5px;">Return to Portal Login</a>
      </div>
    `);
  } catch (error) {
    next(error);
  }
};

/**
 * Resend Verification Email
 */
exports.resendVerification = async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ success: false, message: 'Email address is required.' });
    }

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return res.status(404).json({ success: false, message: 'No registered user match found.' });
    }

    if (user.isEmailVerified) {
      return res.status(400).json({ success: false, message: 'This node identifier is already verified.' });
    }

    const verificationToken = crypto.randomBytes(32).toString('hex');
    user.emailVerificationToken = verificationToken;
    await user.save();

    const verificationLink = `${req.protocol}://${req.get('host')}/api/auth/verify-email/${verificationToken}`;
    const emailHtml = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Resend Email Verification</title>
</head>
<body style="background-color: #0b0f12; color: #e5e2e1; font-family: sans-serif; padding: 20px;">
  <div style="max-width: 500px; margin: 0 auto; background-color: #111518; border: 1px solid #1f272a; border-radius: 12px; padding: 30px;">
    <h2 style="color: #00f5ff; border-bottom: 1px solid #1f272a; padding-bottom: 15px; text-align: center;">Verify Your Account</h2>
    <p>Hello,</p>
    <p>Please click the link below to verify your email endpoint and activate your wallet node.</p>
    <div style="text-align: center; margin: 30px 0;">
      <a href="${verificationLink}" style="background-color: #00f5ff; color: #0b0f12; padding: 12px 24px; border-radius: 8px; font-weight: bold; text-decoration: none; display: inline-block;">Activate Account & Wallet</a>
    </div>
  </div>
</body>
</html>`;

    try {
      await emailService.sendEmail({
        to: user.email,
        subject: 'CryptoVault • Resend Email Verification Protocol',
        html: emailHtml
      });
    } catch (emailErr) {
      console.warn("\n========================================================");
      console.warn("DEVELOPMENT MODE: Resend verification email failed or is not configured.");
      console.warn("Use the following link to verify your account:");
      console.warn(verificationLink);
      console.warn("========================================================\n");
      if (process.env.NODE_ENV === 'production') {
        throw emailErr;
      }
    }

    res.status(200).json({ success: true, message: 'New verification email dispatched to node endpoint.' });
  } catch (error) {
    next(error);
  }
};

/**
 * Check recovery phrase and return masked email if wallet/account exists
 */
exports.checkMnemonic = async (req, res, next) => {
  try {
    const { mnemonic } = req.body;

    if (!mnemonic) {
      return res.status(400).json({ success: false, message: 'Mnemonic recovery phrase is required.' });
    }

    const cleanMnemonic = mnemonic.trim();

    if (!Mnemonic.isValidMnemonic(cleanMnemonic)) {
      return res.status(400).json({ success: false, message: 'Invalid BIP39 mnemonic checksum or unsupported word count.' });
    }

    const hdNode = HDNodeWallet.fromPhrase(cleanMnemonic);
    const address = hdNode.address.toLowerCase();

    // Look up wallet in DB
    const wallet = await Wallet.findOne({ address });
    if (!wallet) {
      return res.status(404).json({ success: false, message: 'No wallet found for this recovery phrase.' });
    }

    const user = await User.findById(wallet.userId);
    if (!user) {
      return res.status(404).json({ success: false, message: 'No linked user account found.' });
    }

    // Mask email
    const emailParts = user.email.split('@');
    const name = emailParts[0];
    const domain = emailParts[1];
    const maskedName = name.substring(0, 2) + '*'.repeat(Math.max(0, name.length - 2));
    const maskedEmail = `${maskedName}@${domain}`;

    res.status(200).json({
      success: true,
      exists: true,
      maskedEmail,
      twoFactorEnabled: user.twoFactorEnabled
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Restore wallet and log in user after credential check
 */
exports.restoreWallet = async (req, res, next) => {
  try {
    const { mnemonic, password } = req.body;

    if (!mnemonic || !password) {
      return res.status(400).json({ success: false, message: 'Mnemonic recovery phrase and password are required.' });
    }

    if (!Mnemonic.isValidMnemonic(mnemonic.trim())) {
      return res.status(400).json({ success: false, message: 'Invalid mnemonic checksum.' });
    }

    const hdNode = HDNodeWallet.fromPhrase(mnemonic.trim());
    const address = hdNode.address.toLowerCase();

    const wallet = await Wallet.findOne({ address });
    if (!wallet) {
      return res.status(404).json({ success: false, message: 'No wallet matching this recovery phrase.' });
    }

    const user = await User.findById(wallet.userId).select('+password +twoFactorSecretHex +twoFactorIvHex +twoFactorAuthTagHex');
    if (!user) {
      return res.status(404).json({ success: false, message: 'No linked user account matches this wallet.' });
    }

    // Validate email verification status
    if (!user.isEmailVerified) {
      return res.status(401).json({ success: false, message: 'Email address unverified. Access Denied.' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid password credentials. Access Denied.' });
    }

    // Check 2FA
    if (user.twoFactorEnabled) {
      const tempToken = jwt.sign({ id: user._id, mfaPending: true }, JWT_SECRET, { expiresIn: '5m' });
      return res.status(200).json({
        success: true,
        mfaRequired: true,
        tempToken,
        message: 'Google 2FA verification challenge required.'
      });
    }

    const { token } = await createSession(user, req, res, false);

    user.lastLogin = Date.now();
    await user.save();
    await logActivity(user._id, 'RESTORE_WALLET_LOGIN_SUCCESS', req);

    res.status(200).json({
      success: true,
      token,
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
    const { email, password, rememberMe } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Identifier and Access Key are required.' });
    }

    const user = await User.findOne({ email: email.toLowerCase() }).select('+password +twoFactorSecretHex +twoFactorIvHex +twoFactorAuthTagHex');
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid credentials. Access Denied.' });
    }

    // Validate email verification status
    if (!user.isEmailVerified) {
      return res.status(401).json({ success: false, isUnverified: true, message: 'Email verification required before accessing the account.' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      await logActivity(user._id, 'LOGIN_FAILED_WRONG_PASSWORD', req);
      return res.status(401).json({ success: false, message: 'Invalid credentials. Access Denied.' });
    }

    await logActivity(user._id, 'CREDENTIALS_VERIFIED', req);

    // Enforce 2FA verification challenge or setup on login
    if (user.twoFactorSecretHex) {
      const secretBase32 = cryptoService.decrypt(
        user.twoFactorSecretHex,
        user.twoFactorIvHex,
        user.twoFactorAuthTagHex
      );

      if (user.twoFactorEnabled) {
        const tempToken = jwt.sign(
          { id: user._id, mfaPending: true, setupRequired: false, rememberMe: !!rememberMe },
          JWT_SECRET,
          { expiresIn: '5m' }
        );
        return res.status(200).json({
          success: true,
          mfaRequired: true,
          setupRequired: false,
          tempToken,
          message: 'Google 2FA verification challenge required.'
        });
      } else {
        // 2FA has never been verified/enabled (first login setup)
        const otpauth_url = `otpauth://totp/CryptoVault:${user.email}?secret=${secretBase32}&issuer=CryptoVault`;
        const qrCodeUrl = await QRCode.toDataURL(otpauth_url);
        const tempToken = jwt.sign(
          { id: user._id, mfaPending: true, setupRequired: true, rememberMe: !!rememberMe },
          JWT_SECRET,
          { expiresIn: '5m' }
        );
        return res.status(200).json({
          success: true,
          mfaRequired: true,
          setupRequired: true,
          qrCode: qrCodeUrl,
          secret: secretBase32,
          tempToken,
          message: 'Google 2FA security setup required.'
        });
      }
    }

    const { token } = await createSession(user, req, res, !!rememberMe);

    // Update last login
    user.lastLogin = Date.now();
    await user.save();
    await logActivity(user._id, 'Login Success', req);

    res.status(200).json({
      success: true,
      token,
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
      window: 10 // Allow clock drift
    });

    if (!verified) {
      await logActivity(user._id, 'MFA_CHALLENGE_FAILED', req);
      return res.status(400).json({ success: false, message: 'Invalid 2FA code. Access Denied.' });
    }

    if (decoded.setupRequired) {
      user.twoFactorEnabled = true;
    }

    user.lastLogin = Date.now();
    await user.save();
    await logActivity(user._id, 'Login Success (2FA Verified)', req);

    const { token } = await createSession(user, req, res, !!decoded.rememberMe);

    res.status(200).json({
      success: true,
      token,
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
      window: 10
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
        window: 10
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
 * Refresh expired JWT Access token using cookies
 */
exports.refreshToken = async (req, res, next) => {
  try {
    const plainRefreshToken = req.cookies?.refreshToken;
    if (!plainRefreshToken) {
      return res.status(401).json({ success: false, message: 'Refresh token credentials are required.' });
    }

    const hashedRefreshToken = crypto.createHash('sha256').update(plainRefreshToken).digest('hex');
    const session = await Session.findOne({ hashedRefreshToken });

    if (!session || session.expiresAt < new Date()) {
      res.clearCookie('refreshToken');
      if (session) await Session.deleteOne({ _id: session._id });
      return res.status(401).json({ success: false, message: 'Account session expired. Re-authenticate.' });
    }

    const user = await User.findById(session.userId);
    if (!user) {
      await Session.deleteOne({ _id: session._id });
      res.clearCookie('refreshToken');
      return res.status(401).json({ success: false, message: 'Associated account not found.' });
    }

    // Refresh Token Rotation: Generate new Refresh Token and Access Token
    const newPlainRefreshToken = crypto.randomBytes(40).toString('hex');
    const newHashedRefreshToken = crypto.createHash('sha256').update(newPlainRefreshToken).digest('hex');

    session.hashedRefreshToken = newHashedRefreshToken;
    // Reset session timer based on current session duration
    session.expiresAt = new Date(Date.now() + (session.expiresAt - session.createdAt));
    await session.save();

    // Check if the cookie was set with expiry (persistent)
    const hasExpiry = req.body?.rememberMe || false; // Or deduce based on session age
    const cookieOptions = {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict'
    };
    if (hasExpiry) {
      cookieOptions.maxAge = 7 * 24 * 60 * 60 * 1000;
    }

    // Set new cookie
    res.cookie('refreshToken', newPlainRefreshToken, cookieOptions);

    const token = jwt.sign({ id: user._id, role: user.role }, JWT_SECRET, { expiresIn: '15m' });

    res.status(200).json({
      success: true,
      token,
      refreshToken: newPlainRefreshToken
    });
  } catch (error) {
    res.status(401).json({ success: false, message: 'Invalid or expired session refresh credentials.' });
  }
};

/**
 * Auto-login checker for trusted device session cookie
 */
exports.autoLogin = async (req, res, next) => {
  try {
    const plainRefreshToken = req.cookies?.refreshToken;
    if (!plainRefreshToken) {
      return res.status(401).json({ success: false, message: 'No active session cookie found.' });
    }

    const hashedRefreshToken = crypto.createHash('sha256').update(plainRefreshToken).digest('hex');
    const session = await Session.findOne({ hashedRefreshToken });

    if (!session || session.expiresAt < new Date()) {
      res.clearCookie('refreshToken');
      if (session) await Session.deleteOne({ _id: session._id });
      return res.status(401).json({ success: false, message: 'Session expired or invalid.' });
    }

    const user = await User.findById(session.userId);
    if (!user) {
      await Session.deleteOne({ _id: session._id });
      res.clearCookie('refreshToken');
      return res.status(401).json({ success: false, message: 'User node not found.' });
    }

    // Check verification status
    if (!user.isEmailVerified) {
      return res.status(401).json({ success: false, message: 'Email address unverified.' });
    }

    // Refresh Token Rotation (RTR) on auto-login
    const newPlainRefreshToken = crypto.randomBytes(40).toString('hex');
    const newHashedRefreshToken = crypto.createHash('sha256').update(newPlainRefreshToken).digest('hex');

    session.hashedRefreshToken = newHashedRefreshToken;
    await session.save();

    res.cookie('refreshToken', newPlainRefreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict'
    });

    const token = jwt.sign({ id: user._id, role: user.role }, JWT_SECRET, { expiresIn: '15m' });

    res.status(200).json({
      success: true,
      token,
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
 * Change master password (no 2FA/OTP check required unless configured)
 */
exports.changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword, confirmPassword, twoFactorCode } = req.body;

    if (!currentPassword || !newPassword || !confirmPassword) {
      return res.status(400).json({ success: false, message: 'Current password, new password, and password confirmation are required.' });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({ success: false, message: 'New passwords do not match.' });
    }

    if (!validatePasswordStrength(newPassword)) {
      return res.status(400).json({ success: false, message: 'New password must contain at least 8 characters with uppercase, lowercase, digit, and special characters.' });
    }

    const user = await User.findById(req.user.id).select('+password +twoFactorSecretHex +twoFactorIvHex +twoFactorAuthTagHex');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      return res.status(400).json({ success: false, message: 'Incorrect current password.' });
    }

    // Verify 2FA if active (MANDATORY checkpoint for changing password)
    if (user.twoFactorEnabled) {
      if (!twoFactorCode) {
        return res.status(400).json({ success: false, message: 'Google 2FA verification code is required to change password.' });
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
        window: 10
      });

      if (!verified) {
        return res.status(400).json({ success: false, message: 'Invalid Google 2FA verification code.' });
      }
    }

    // Set new password (pre-save hook will hash it)
    user.password = newPassword;
    await user.save();

    // Revoke all active sessions
    await Session.deleteMany({ userId: user._id });

    res.clearCookie('refreshToken', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict'
    });

    await logActivity(user._id, 'Password Changed Successfully', req);

    res.status(200).json({
      success: true,
      message: 'Master Access password updated successfully. Please log in again.'
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Initiate Forgot Password flow (Dispatches OTP code)
 */
exports.forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ success: false, message: 'Registered email address is required.' });
    }

    const genericResponseMsg = 'If that email is registered, a password reset code has been sent.';

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return res.status(200).json({
        success: true,
        message: genericResponseMsg
      });
    }

    // Generate secure 6-digit OTP code
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    user.resetPasswordOTP = crypto.createHash('sha256').update(otp).digest('hex');
    user.resetPasswordOTPExpire = Date.now() + 15 * 60 * 1000; // 15 minutes expiry
    user.resetPasswordAttempts = 0; // Reset previous attempts

    await user.save();

    const userAgent = req.headers['user-agent'];
    const { browser, device } = parseUserAgent(userAgent);
    const rawIp = req.ip || req.headers['x-forwarded-for'] || '127.0.0.1';
    const ip = rawIp === '::1' || rawIp.includes('127.0.0.1') ? '127.0.0.1' : rawIp;
    const reqTime = new Date().toUTCString();
    const userName = user.name || 'User';

    const emailHtml = `<!DOCTYPE html>
<html>
<body style="background-color: #0b0f12; color: #e5e2e1; font-family: sans-serif; padding: 20px;">
  <div style="max-width: 500px; margin: 0 auto; background-color: #111518; border: 1px solid #1f272a; padding: 30px; border-radius: 12px;">
    <h2 style="color: #00f5ff; text-align: center;">Password Reset Request</h2>
    <p>Hello ${userName},</p>
    <p>Please use the following verification code to reset your password:</p>
    <div style="text-align: center; background-color: #161c20; border: 1px dashed #00f5ff; padding: 20px; border-radius: 8px; font-size: 32px; font-weight: bold; color: #00f5ff; letter-spacing: 4px; margin: 20px 0;">
      ${otp}
    </div>
    <p style="font-size: 11px; color: #849495;">Valid for 15 minutes. IP Address requesting: ${ip} on ${device}/${browser}.</p>
  </div>
</body>
</html>`;

    await emailService.sendEmail({
      to: user.email,
      subject: 'CryptoVault • Password Reset Verification Code',
      html: emailHtml
    });

    await logActivity(user._id, 'Password Reset Code Requested (OTP Sent)', req);

    res.status(200).json({
      success: true,
      message: genericResponseMsg
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Handle password reset from OTP verification code
 */
exports.resetPasswordOtp = async (req, res, next) => {
  try {
    const { email, otp, password, confirmPassword, twoFactorCode } = req.body;

    if (!email || !otp || !password || !confirmPassword) {
      return res.status(400).json({ success: false, message: 'Please provide email, verification code, and new passwords.' });
    }

    if (password !== confirmPassword) {
      return res.status(400).json({ success: false, message: 'Passwords do not match.' });
    }

    if (!validatePasswordStrength(password)) {
      return res.status(400).json({ success: false, message: 'Password must contain at least 8 characters with uppercase, lowercase, digit, and special characters.' });
    }

    const user = await User.findOne({ email: email.toLowerCase() }).select('+resetPasswordOTP +resetPasswordOTPExpire +resetPasswordAttempts +twoFactorSecretHex +twoFactorIvHex +twoFactorAuthTagHex');
    if (!user) {
      return res.status(400).json({ success: false, message: 'Invalid verification parameters.' });
    }

    // Protect against brute-force attacks by limiting attempts
    if (user.resetPasswordAttempts >= 5) {
      return res.status(400).json({ success: false, message: 'Too many invalid attempts. Please request a new verification code.' });
    }

    // Check expiration
    if (!user.resetPasswordOTPExpire || user.resetPasswordOTPExpire < Date.now()) {
      return res.status(400).json({ success: false, message: 'Verification code has expired.' });
    }

    // Hash OTP to verify
    const hashedOTP = crypto.createHash('sha256').update(otp).digest('hex');
    if (hashedOTP !== user.resetPasswordOTP) {
      user.resetPasswordAttempts += 1;
      await user.save();
      return res.status(400).json({ success: false, message: 'Invalid verification code.' });
    }

    // Handle Google Authenticator (2FA) verification if active
    if (user.twoFactorEnabled) {
      if (!twoFactorCode) {
        return res.status(200).json({
          success: true,
          twoFactorRequired: true,
          message: 'Google 2FA security verification code is required to finalize password reset.'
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
        return res.status(400).json({ success: false, message: 'Invalid 2FA verification code. Reset aborted.' });
      }
    }

    // Update password
    user.password = password;
    user.resetPasswordOTP = undefined;
    user.resetPasswordOTPExpire = undefined;
    user.resetPasswordAttempts = 0;
    await user.save();

    // Revoke all sessions and clear current cookies
    await Session.deleteMany({ userId: user._id });
    res.clearCookie('refreshToken', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict'
    });

    await logActivity(user._id, 'Password Reset Success (OTP Verified)', req);

    res.status(200).json({
      success: true,
      message: 'Password reset successfully. Please log in again.'
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Handle password reset from token link
 */
exports.resetPassword = async (req, res, next) => {
  try {
    const { token } = req.params;
    const { password, confirmPassword, twoFactorCode } = req.body;

    if (!password || !confirmPassword) {
      return res.status(400).json({ success: false, message: 'Please provide both password and password confirmation.' });
    }

    if (password !== confirmPassword) {
      return res.status(400).json({ success: false, message: 'Passwords do not match.' });
    }

    if (!validatePasswordStrength(password)) {
      return res.status(400).json({ success: false, message: 'Password must contain at least 8 characters with uppercase, lowercase, digit, and special characters.' });
    }

    const resetPasswordToken = crypto.createHash('sha256').update(token).digest('hex');
    const user = await User.findOne({
      resetPasswordToken,
      resetPasswordExpire: { $gt: Date.now() }
    }).select('+twoFactorSecretHex +twoFactorIvHex +twoFactorAuthTagHex');

    if (!user) {
      return res.status(400).json({ success: false, message: 'Invalid or expired password reset token.' });
    }

    // Handle Google Authenticator (2FA) verification if active
    if (user.twoFactorEnabled) {
      if (!twoFactorCode) {
        return res.status(200).json({
          success: true,
          twoFactorRequired: true,
          message: 'Google 2FA security verification code is required to finalize password reset.'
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
        window: 10
      });

      if (!verified) {
        return res.status(400).json({ success: false, message: 'Invalid 2FA verification code. Reset aborted.' });
      }
    }

    // Update password
    user.password = password;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpire = undefined;
    await user.save();

    // Revoke all sessions and clear current cookies
    await Session.deleteMany({ userId: user._id });
    res.clearCookie('refreshToken', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict'
    });

    await logActivity(user._id, 'Password Reset Success', req);

    res.status(200).json({
      success: true,
      message: 'Password reset successfully. Please log in again.'
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Logout the user, delete all sessions, and clear cookies
 */
exports.logout = async (req, res, next) => {
  try {
    const plainRefreshToken = req.cookies?.refreshToken;
    if (plainRefreshToken) {
      const hashedRefreshToken = crypto.createHash('sha256').update(plainRefreshToken).digest('hex');
      const session = await Session.findOne({ hashedRefreshToken });
      if (session) {
        // Invalidate all active sessions for this user node
        await Session.deleteMany({ userId: session.userId });
      }
    }

    res.clearCookie('refreshToken', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict'
    });

    res.status(200).json({
      success: true,
      message: 'Logged out from all active sessions successfully.'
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
    const { email, mnemonic, newPassword, confirmPassword, twoFactorCode } = req.body;

    if (!email || !mnemonic || !newPassword || !confirmPassword) {
      return res.status(400).json({ success: false, message: 'Email, mnemonic recovery phrase, and new passwords are required.' });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({ success: false, message: 'Passwords do not match.' });
    }

    if (!validatePasswordStrength(newPassword)) {
      return res.status(400).json({ success: false, message: 'New password must contain at least 8 characters with uppercase, lowercase, digit, and special characters.' });
    }

    const user = await User.findOne({ email: email.toLowerCase() }).select('+recoveryMnemonicHash +twoFactorSecretHex +twoFactorIvHex +twoFactorAuthTagHex');
    if (!user) {
      return res.status(404).json({ success: false, message: 'No registered account found with that email identifier.' });
    }

    // Verify recovery phrase mnemonic hash
    const isMnemonicMatch = await bcrypt.compare(mnemonic.trim().toLowerCase(), user.recoveryMnemonicHash);
    if (!isMnemonicMatch) {
      return res.status(400).json({ success: false, message: 'Invalid recovery mnemonic phrase.' });
    }

    // Handle 2FA check if enabled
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
        window: 10
      });

      if (!verified) {
        return res.status(400).json({ success: false, message: 'Invalid 2FA verification code. Recovery aborted.' });
      }
    }

    // Update password
    user.password = newPassword;
    await user.save();

    // Revoke all sessions on recovery reset
    await Session.deleteMany({ userId: user._id });

    await logActivity(user._id, 'PASSWORD_RECOVERED_BY_MNEMONIC', req);

    res.status(200).json({
      success: true,
      message: 'Master access password reset successfully. You can now log in using your new credentials.'
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Developer Diagnostics Endpoint (strictly blocked in production)
 */
exports.getDiagnostics = async (req, res, next) => {
  try {
    if (process.env.NODE_ENV === 'production') {
      return res.status(403).json({ success: false, message: 'Diagnostics page is disabled in production mode.' });
    }

    const user = await User.findById(req.user.id);
    const activeWallet = await Wallet.findOne({ userId: req.user.id, isDefault: true });

    // Retrieve active session expiry
    const plainRefreshToken = req.cookies?.refreshToken;
    let sessionExpiration = 'N/A';
    if (plainRefreshToken) {
      const hashedRefreshToken = crypto.createHash('sha256').update(plainRefreshToken).digest('hex');
      const session = await Session.findOne({ hashedRefreshToken });
      if (session) {
        sessionExpiration = session.expiresAt;
      }
    }

    res.status(200).json({
      success: true,
      diagnostics: {
        authenticationStatus: 'Authenticated',
        sessionStatus: 'Active',
        jwtValidity: 'Valid (Expires 15m)',
        mongoUserId: user._id,
        linkedWalletId: activeWallet ? activeWallet._id : 'None',
        walletAddress: activeWallet ? activeWallet.address : 'None',
        twoFactorEnabled: user.twoFactorEnabled,
        lastLogin: user.lastLogin || 'N/A',
        sessionExpiration
      }
    });
  } catch (error) {
    next(error);
  }
};
