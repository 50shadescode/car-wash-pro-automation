const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('./models/User');
require('dotenv').config();

async function seedAdmin() {
  try {
    const name = process.env.ADMIN_NAME || 'System Administrator';
    const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD || '';
    if (!process.env.MONGO_URI || !email || password.length < 10) {
      throw new Error('Set MONGO_URI, ADMIN_EMAIL and a unique ADMIN_PASSWORD (at least 10 characters) in server/.env.');
    }
    await mongoose.connect(process.env.MONGO_URI);
    const existing = await User.findOne({ email });
    if (existing) {
      console.log('An account with this admin email already exists. No changes made.');
      return;
    }
    const user = await User.create({ name, email, password: await bcrypt.hash(password, 12), role: 'admin' });
    console.log(`Admin account created: ${user.email}`);
  } catch (error) {
    console.error('Admin setup failed:', error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect().catch(() => {});
  }
}
seedAdmin();
