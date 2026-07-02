const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { protect } = require('../middleware/auth');

const rateLimit = require('express-rate-limit');

const forgotPasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // Limit each IP to 100 requests per windowMs for testing/dev comfort
  message: {
    success: false,
    message: 'Too many password recovery attempts. Please try again after 15 minutes.'
  }
});

// Public authentication routes
router.post('/register', authController.register);
router.post('/login', authController.login);
router.post('/verify-2fa', authController.verifyMFA);
router.post('/refresh-token', authController.refreshToken);
router.post('/recover-key', authController.recoverAccount);
router.post('/auto-login', authController.autoLogin);
router.post('/forgot-password', forgotPasswordLimiter, authController.forgotPassword);
router.post('/reset-password/:token', authController.resetPassword);
router.post('/reset-password-otp', authController.resetPasswordOtp);
router.post('/logout', authController.logout);

// Protected account action routes
router.get('/profile', protect, authController.getProfile);
router.post('/setup-2fa', protect, authController.setup2FA);
router.post('/activate-2fa', protect, authController.activate2FA);
router.post('/disable-2fa', protect, authController.disable2FA);
router.post('/change-password', protect, authController.changePassword);
router.get('/logs', protect, authController.getActivityLogs);

module.exports = router;
