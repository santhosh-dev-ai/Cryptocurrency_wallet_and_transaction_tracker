const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect, authorize('ADMIN')); // Strictly secure admin-only routes

router.get('/users', adminController.getUsers);
router.delete('/users/delete/:userId', adminController.deleteUser);
router.post('/users/suspend/:userId', adminController.toggleSuspendUser);
router.get('/stats', adminController.getPlatformStats);
router.get('/health', adminController.getServerHealth);

module.exports = router;
