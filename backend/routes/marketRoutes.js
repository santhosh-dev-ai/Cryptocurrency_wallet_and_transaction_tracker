const express = require('express');
const router = express.Router();
const marketController = require('../controllers/marketController');
const { protect } = require('../middleware/auth');

router.use(protect); // Secure market analytics tracking

router.get('/prices', marketController.getLivePrices);
router.get('/history/:coinId', marketController.getCoinHistory);
router.get('/news', marketController.getLiveNews);

module.exports = router;
