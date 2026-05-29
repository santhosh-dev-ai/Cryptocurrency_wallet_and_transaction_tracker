const express = require('express');
const router = express.Router();
const walletController = require('../controllers/walletController');
const { protect } = require('../middleware/auth');

router.use(protect); // All wallet endpoints are protected

router.post('/create', walletController.createWallet);
router.post('/import', walletController.importWallet);
router.post('/connect', walletController.connectWallet);
router.get('/list', walletController.getWallets);
router.post('/export', walletController.exportWallet);

module.exports = router;
