const express = require('express');
const { register, login, me } = require('../controllers/authController');
const User = require('../models/User');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.post('/register', authenticate, authorize('admin'), register);
router.post('/login', login);
router.get('/me', authenticate, me);
router.get('/users', authenticate, authorize('admin'), async (req, res) => {
  try {
    const users = await User.find().select('-password').sort({ createdAt: -1 }).lean();
    return res.json(users);
  } catch {
    return res.status(500).json({ msg: 'Failed to fetch staff list.' });
  }
});

module.exports = router;
