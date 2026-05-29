const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { protect } = require('../middleware/auth');

// Public authentication routes
router.post('/register', authController.register);
router.post('/login', authController.login);
router.post('/verify-2fa', authController.verifyMFA);
router.post('/refresh-token', authController.refreshToken);
router.post('/recover-key', authController.recoverAccount);

// Protected account action routes
router.get('/profile', protect, authController.getProfile);
router.post('/setup-2fa', protect, authController.setup2FA);
router.post('/activate-2fa', protect, authController.activate2FA);
router.post('/disable-2fa', protect, authController.disable2FA);
router.post('/change-password', protect, authController.changePassword);
router.get('/logs', protect, authController.getActivityLogs);

module.exports = router;
