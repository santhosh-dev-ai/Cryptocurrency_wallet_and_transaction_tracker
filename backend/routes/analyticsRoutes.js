const express = require('express');
const router = express.Router();
const analyticsController = require('../controllers/analyticsController');
const { protect } = require('../middleware/auth');

router.use(protect); // All analytics endpoints are protected

router.get('/wallet', analyticsController.getWalletAnalytics);
router.get('/network', analyticsController.getNetworkAnalytics);
router.get('/whale', analyticsController.getWhaleAlerts);

module.exports = router;
