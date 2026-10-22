const express = require('express');
const router = express.Router();
const {
    loginUser,
    registerUser,
    getUsers,
    deleteUser,
    updateUser,
    getCustomers,
    sendOTP,
    updateProfile,
    sendLoginOTP,
    verifyLoginOTP
} = require('../controllers/authController');
const { protect, admin, adminOrUser } = require('../middleware/authMiddleware');

router.post('/login', loginUser);
router.post('/send-login-otp', sendLoginOTP);
router.post('/verify-login-otp', verifyLoginOTP);
router.post('/send-otp', protect, sendOTP);
router.put('/profile', protect, updateProfile);
router.route('/register').post(protect, adminOrUser, registerUser);
router.route('/users').get(protect, admin, getUsers);
router.route('/customers').get(protect, adminOrUser, getCustomers);
router
    .route('/:id')
    .delete(protect, admin, deleteUser)
    .put(protect, adminOrUser, updateUser);

module.exports = router;