const jwt = require('jsonwebtoken');
const speakeasy = require('speakeasy');
const QRCode = require('qrcode');
const crypto = require('crypto');
const User = require('../models/User');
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

  // Device/OS detection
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
const createSession = async (user, req, res) => {
  const plainRefreshToken = crypto.randomBytes(40).toString('hex');
  const hashedRefreshToken = crypto.createHash('sha256').update(plainRefreshToken).digest('hex');

  const { browser, device } = parseUserAgent(req.headers['user-agent']);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days duration

  // Save the refresh session in MongoDB
  await Session.create({
    userId: user._id,
    hashedRefreshToken,
    deviceInfo: device,
    browserInfo: browser,
    expiresAt
  });

  // Store refresh token in secure HTTP-only cookie
  res.cookie('refreshToken', plainRefreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 7 * 24 * 60 * 60 * 1000
  });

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

    // Generate 12-word recovery mnemonic phrase
    const { ethers } = require('ethers');
    const bcrypt = require('bcrypt');
    const recoveryMnemonic = ethers.Wallet.createRandom().mnemonic.phrase;
    const salt = await bcrypt.genSalt(10);
    const recoveryMnemonicHash = await bcrypt.hash(recoveryMnemonic, salt);

    // Create user
    const user = await User.create({ name, email, password, recoveryMnemonicHash });
    await logActivity(user._id, 'ACCOUNT_CREATED', req);

    const { token, refreshToken } = await createSession(user, req, res);

    res.status(201).json({
      success: true,
      message: 'Node initialized successfully.',
      token,
      refreshToken,
      mnemonic: recoveryMnemonic, // RETURNED ONLY ONCE ON SIGNUP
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

    // If 2FA is active, prompt step 2 verification with a short-lived temp token
    if (user.twoFactorEnabled) {
      const tempToken = jwt.sign({ id: user._id, mfaPending: true }, JWT_SECRET, { expiresIn: '5m' });
      return res.status(200).json({
        success: true,
        mfaRequired: true,
        tempToken,
        message: 'Google 2FA credentials challenge required.'
      });
    }

    const { token, refreshToken } = await createSession(user, req, res);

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

    const { token, refreshToken } = await createSession(user, req, res);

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
 * Refresh expired JWT Access token using HTTP-only cookies and RTR
 */
exports.refreshToken = async (req, res, next) => {
  try {
    const plainRefreshToken = req.cookies?.refreshToken || req.body?.refreshToken;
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
    session.expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // Reset session timer
    await session.save();

    // Set new cookie
    res.cookie('refreshToken', newPlainRefreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000
    });

    const token = jwt.sign({ id: user._id, role: user.role }, JWT_SECRET, { expiresIn: '15m' });

    res.status(200).json({
      success: true,
      token,
      refreshToken: newPlainRefreshToken // Keep in body for older compatibility if needed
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

    // Refresh Token Rotation (RTR) on auto-login
    const newPlainRefreshToken = crypto.randomBytes(40).toString('hex');
    const newHashedRefreshToken = crypto.createHash('sha256').update(newPlainRefreshToken).digest('hex');

    session.hashedRefreshToken = newHashedRefreshToken;
    session.expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await session.save();

    res.cookie('refreshToken', newPlainRefreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000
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
 * Change master password (no 2FA/OTP check required)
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
        window: 1
      });

      if (!verified) {
        return res.status(400).json({ success: false, message: 'Invalid Google 2FA verification code.' });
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
 * Initiate Forgot Password flow (Dispatches OTP code)
 */
exports.forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ success: false, message: 'Registered email address is required.' });
    }

    // Keep generic response format: "If that email is registered, a password reset code has been sent."
    const genericResponseMsg = 'If that email is registered, a password reset code has been sent.';

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(200).json({
        success: true,
        message: genericResponseMsg
      });
    }

    // Generate secure 6-digit OTP code
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    console.log('OTP generated');
    user.resetPasswordOTP = crypto.createHash('sha256').update(otp).digest('hex');
    user.resetPasswordOTPExpire = Date.now() + 15 * 60 * 1000; // 15 minutes expiry
    user.resetPasswordAttempts = 0;

    await user.save();

    const userAgent = req.headers['user-agent'];
    const { browser, device } = parseUserAgent(userAgent);
    const rawIp = req.ip || req.headers['x-forwarded-for'] || '127.0.0.1';
    const ip = rawIp === '::1' || rawIp.includes('127.0.0.1') ? '127.0.0.1' : rawIp;
    const reqTime = new Date().toUTCString();
    const userName = user.name || 'User';

    const emailHtml = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Password Reset Verification</title>
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      background-color: #0b0f12;
      color: #e5e2e1;
      margin: 0;
      padding: 0;
    }
    .wrapper {
      width: 100%;
      background-color: #0b0f12;
      padding: 40px 0;
    }
    .container {
      max-width: 500px;
      margin: 0 auto;
      background-color: #111518;
      border: 1px solid #1f272a;
      border-radius: 12px;
      padding: 30px;
      box-shadow: 0 4px 20px rgba(0, 0, 0, 0.4);
    }
    .header {
      text-align: center;
      margin-bottom: 30px;
      border-bottom: 1px solid #1f272a;
      padding-bottom: 20px;
    }
    .brand-title {
      font-size: 24px;
      font-weight: bold;
      color: #00f5ff;
      letter-spacing: -0.5px;
      margin: 0;
    }
    .brand-subtitle {
      font-size: 10px;
      color: #849495;
      text-transform: uppercase;
      letter-spacing: 1px;
      margin-top: 5px;
    }
    .title {
      font-size: 20px;
      font-weight: 600;
      color: #ffffff;
      margin-top: 20px;
      margin-bottom: 0;
    }
    .greeting {
      font-size: 15px;
      line-height: 1.5;
      margin-bottom: 20px;
      color: #ffffff;
    }
    .content-text {
      font-size: 14px;
      line-height: 1.6;
      color: #a4b4b5;
      margin-bottom: 35px;
    }
    .otp-card {
      background-color: #161c20;
      border: 1px dashed #00f5ff;
      border-radius: 8px;
      padding: 24px;
      text-align: center;
      margin-bottom: 35px;
    }
    .otp-label {
      font-size: 11px;
      color: #849495;
      text-transform: uppercase;
      letter-spacing: 1.5px;
      margin-bottom: 10px;
    }
    .otp-code {
      font-size: 36px;
      font-weight: bold;
      color: #00f5ff;
      letter-spacing: 4px;
      margin: 0;
    }
    .otp-expires {
      font-size: 11px;
      color: #849495;
      margin-top: 10px;
    }
    .notice-box {
      background-color: rgba(255, 51, 102, 0.05);
      border: 1px solid rgba(255, 51, 102, 0.2);
      border-radius: 8px;
      padding: 16px;
      margin-bottom: 30px;
    }
    .notice-title {
      font-size: 13px;
      font-weight: bold;
      color: #ff3366;
      margin-bottom: 8px;
    }
    .notice-list {
      margin: 0;
      padding-left: 18px;
      font-size: 12px;
      color: #ffb3c6;
      line-height: 1.6;
    }
    .info-table {
      width: 100%;
      border-top: 1px solid #1f272a;
      padding-top: 20px;
      margin-bottom: 30px;
      font-size: 12px;
      color: #849495;
    }
    .info-row {
      display: flex;
      justify-content: space-between;
      margin-bottom: 6px;
    }
    .info-value {
      color: #ffffff;
      font-weight: 500;
    }
    .footer {
      text-align: center;
      font-size: 11px;
      color: #556263;
      line-height: 1.6;
      border-top: 1px solid #1f272a;
      padding-top: 20px;
      margin-top: 40px;
    }
    .support-link {
      color: #00f5ff;
      text-decoration: none;
    }
  </style>
</head>
<body>
  <div class="wrapper">
    <div class="container">
      <div class="header">
        <h1 class="brand-title">CryptoVault</h1>
        <div class="brand-subtitle">AI-Powered Blockchain Wallet & Security Platform</div>
        <h2 class="title">Password Reset Verification</h2>
      </div>
      
      <div class="greeting">Hello <span style="color: #00f5ff; font-weight: bold;">${userName}</span>,</div>
      
      <p class="content-text">
        We received a request to reset the password for your CryptoVault account. 
        If you made this request, please use the secure one-time verification code below to authorize the changes.
      </p>
      
      <div class="otp-card">
        <div class="otp-label">Verification Code</div>
        <div class="otp-code">${otp}</div>
        <div class="otp-expires">Valid for 15 minutes</div>
      </div>
      
      <div class="notice-box">
        <div class="notice-title">🔒 Security Notice</div>
        <ul class="notice-list">
          <li>Never share this verification code with anyone.</li>
          <li>CryptoVault staff will never ask for your verification code.</li>
          <li>If you did not request this password reset, please ignore this email. Your credentials remain safe.</li>
        </ul>
      </div>
      
      <div class="info-table">
        <div class="info-row">
          <span>Request Time:</span>
          <span class="info-value">${reqTime}</span>
        </div>
        <div class="info-row">
          <span>Device / Browser:</span>
          <span class="info-value">${device} / ${browser}</span>
        </div>
        <div class="info-row">
          <span>IP Address:</span>
          <span class="info-value">${ip}</span>
        </div>
      </div>
      
      <div class="content-text" style="text-align: center; font-size: 12px; margin-bottom: 0;">
        Need help? Contact <a href="mailto:support@santo-ken.me" class="support-link">support@santo-ken.me</a> or visit <a href="https://www.santo-ken.me" target="_blank" class="support-link">santo-ken.me</a>.
      </div>
      
      <div class="footer">
        © 2026 CryptoVault • Secure Blockchain Wallet Platform<br>
        Powered by AI Security & Blockchain Intelligence<br>
        This is an automated security transmission. Please do not reply directly.
      </div>
    </div>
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

    const user = await User.findOne({ email }).select('+resetPasswordOTP +resetPasswordOTPExpire +resetPasswordAttempts +twoFactorSecretHex +twoFactorIvHex +twoFactorAuthTagHex');
    if (!user) {
      return res.status(400).json({ success: false, message: 'Invalid or expired verification code.' });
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

    // Send confirmation email
    const emailText = `Hello,

Your password has been changed successfully.

If you did not perform this action, please contact support immediately.`;

    await emailService.sendEmail({
      to: user.email,
      subject: 'NEON_WALLET - Password Changed Successfully',
      text: emailText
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
        window: 1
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

    // Send confirmation email
    const emailText = `Hello,

Your password has been changed successfully.

If you did not perform this action, please contact support immediately.`;

    await emailService.sendEmail({
      to: user.email,
      subject: 'NEON_WALLET - Password Changed Successfully',
      text: emailText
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
 * Logout the user, delete the session, and clear cookies
 */
exports.logout = async (req, res, next) => {
  try {
    const plainRefreshToken = req.cookies?.refreshToken;
    if (plainRefreshToken) {
      const hashedRefreshToken = crypto.createHash('sha256').update(plainRefreshToken).digest('hex');
      await Session.deleteOne({ hashedRefreshToken });
    }

    res.clearCookie('refreshToken', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict'
    });

    res.status(200).json({
      success: true,
      message: 'Logged out successfully.'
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

    const user = await User.findOne({ email }).select('+recoveryMnemonicHash +twoFactorSecretHex +twoFactorIvHex +twoFactorAuthTagHex');
    if (!user) {
      return res.status(404).json({ success: false, message: 'No registered account found with that email identifier.' });
    }

    // Verify recovery phrase mnemonic hash
    const bcrypt = require('bcrypt');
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
        window: 1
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
