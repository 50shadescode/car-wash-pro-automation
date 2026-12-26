const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('./models/User');
require('dotenv').config();

async function createStaff() {
  try {
    const name = process.env.STAFF_NAME || 'CarWash Staff';
    const email = (process.env.STAFF_EMAIL || '').trim().toLowerCase();
    const password = process.env.STAFF_PASSWORD || '';
    if (!process.env.MONGO_URI || !email || password.length < 10) {
      throw new Error('Set MONGO_URI, STAFF_EMAIL and a unique STAFF_PASSWORD (at least 10 characters) in server/.env.');
    }
    await mongoose.connect(process.env.MONGO_URI);
    if (await User.findOne({ email })) {
      console.log('A staff account with this email already exists. No changes made.');
      return;
    }
    const user = await User.create({ name, email, password: await bcrypt.hash(password, 12), role: 'staff' });
    console.log(`Staff account created: ${user.email}`);
  } catch (error) {
    console.error('Staff setup failed:', error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect().catch(() => {});
  }
}
createStaff();
