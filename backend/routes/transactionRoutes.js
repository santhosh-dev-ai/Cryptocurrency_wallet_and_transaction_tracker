const express = require('express');
const router = express.Router();
const transactionController = require('../controllers/transactionController');
const { protect } = require('../middleware/auth');

router.use(protect); // All transaction endpoints are protected

router.post('/send', transactionController.sendTransaction);
router.get('/history', transactionController.getTransactionHistory);
router.get('/gas', transactionController.getGasEstimates);
router.get('/details/:txHash', transactionController.getTransactionDetails);

module.exports = router;
