const User = require('../models/User');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

exports.register = async (req, res) => {
  try {
    const { name, email, password } = req.body || {};
    if (![name, email, password].every(v => typeof v === 'string' && v.trim())) {
      return res.status(400).json({ msg: 'Name, email and password are required.' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return res.status(400).json({ msg: 'Enter a valid email address.' });
    if (password.length < 10) return res.status(400).json({ msg: 'Password must be at least 10 characters.' });
    const normalizedEmail = email.trim().toLowerCase();
    if (await User.findOne({ email: normalizedEmail })) return res.status(409).json({ msg: 'An account with this email already exists.' });

    const user = await User.create({
      name: name.trim(), email: normalizedEmail,
      password: await bcrypt.hash(password, 12), role: 'staff'
    });
    return res.status(201).json({ msg: 'Staff account created.', user: { id: user._id, name: user.name, email: user.email, role: user.role } });
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ msg: 'An account with this email already exists.' });
    return res.status(500).json({ msg: 'Unable to create account.' });
  }
};

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
      return res.status(400).json({ msg: 'Email and password are required.' });
    }
    const user = await User.findOne({ email: email.trim().toLowerCase() });
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ msg: 'Invalid email or password.' });
    }
    if (!process.env.JWT_SECRET) return res.status(500).json({ msg: 'Authentication is not configured.' });
    const token = jwt.sign({ id: user._id.toString(), role: user.role }, process.env.JWT_SECRET, { expiresIn: '8h' });
    return res.json({ token, user: { id: user._id, name: user.name, email: user.email, role: user.role } });
  } catch {
    return res.status(500).json({ msg: 'Unable to sign in right now.' });
  }
};

exports.me = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-password').lean();
    if (!user) return res.status(404).json({ msg: 'Account not found.' });
    return res.json({ user });
  } catch {
    return res.status(500).json({ msg: 'Unable to load account.' });
  }
};
