const express = require('express');
const mongoose = require('mongoose');
const Booking = require('../models/Booking');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();
const prices = { 'Basic Wash': 800, 'Executive Wash': 1500, 'Full Detail': 3000 };
const services = Object.keys(prices);
const statuses = ['pending', 'arrived', 'in-progress', 'completed', 'cancelled'];

function normalizePlate(value) {
  return String(value || '').toUpperCase().replace(/\s+/g, ' ').trim();
}

// Public customer booking. The server, not the browser, decides the price.
router.post('/', async (req, res) => {
  try {
    const { customerName, email, phone, vehicleType, licensePlate, service, date, time } = req.body || {};
    if (![customerName, email, phone, vehicleType, licensePlate, service, date, time].every(v => typeof v === 'string' && v.trim())) {
      return res.status(400).json({ msg: 'Please complete all booking fields.' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return res.status(400).json({ msg: 'Enter a valid email address.' });
    if (!/^(?:\+?254|0)\d{9}$/.test(phone.replace(/[\s-]/g, ''))) return res.status(400).json({ msg: 'Enter a valid Kenyan phone number.' });
    if (!['Sedan', 'SUV', 'Motorbike'].includes(vehicleType)) return res.status(400).json({ msg: 'Select a valid vehicle type.' });
    if (!services.includes(service)) return res.status(400).json({ msg: 'Select a valid service.' });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) return res.status(400).json({ msg: 'Select a valid booking date.' });
    if (date < new Date().toISOString().slice(0, 10)) return res.status(400).json({ msg: 'Booking date cannot be in the past.' });
    if (!/^(0[1-9]|1[0-2]):00 (AM|PM)$/.test(time)) return res.status(400).json({ msg: 'Select a valid time slot.' });

    const plate = normalizePlate(licensePlate);
    const booking = await Booking.create({
      customerName: customerName.trim(), email: email.trim().toLowerCase(),
      phone: phone.trim(), vehicleType, licensePlate: plate, service, date, time,
      totalPrice: prices[service], status: 'pending', paymentStatus: 'pending'
    });
    return res.status(201).json({ msg: 'Booking created. Payment has not yet been collected.', booking });
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ msg: 'A booking with these details already exists.' });
    return res.status(400).json({ msg: 'Could not create booking. Check the details and try again.' });
  }
});

// All operational records require staff/admin authentication.
router.get('/', authenticate, authorize('staff', 'admin'), async (req, res) => {
  try {
    const bookings = await Booking.find().sort({ createdAt: -1 }).limit(500).lean();
    return res.json(bookings);
  } catch {
    return res.status(500).json({ msg: 'Unable to load bookings.' });
  }
});

// CCTV demo endpoint: mark an existing pending booking as arrived.
router.get('/scan/:plate', authenticate, authorize('staff', 'admin'), async (req, res) => {
  try {
    const plate = normalizePlate(req.params.plate);
    if (!plate) return res.status(400).json({ msg: 'Enter a licence plate.' });
    const booking = await Booking.findOneAndUpdate(
      { licensePlate: plate, status: 'pending' },
      { $set: { status: 'arrived' } }, { new: true }
    );
    if (!booking) return res.status(404).json({ msg: 'No pending booking found for this plate.' });
    return res.json({ msg: 'Vehicle arrival recorded.', booking });
  } catch {
    return res.status(500).json({ msg: 'Vehicle scan failed.' });
  }
});

router.put('/:id', authenticate, authorize('staff', 'admin'), async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ msg: 'Invalid booking ID.' });
    const { status } = req.body || {};
    if (!statuses.includes(status)) return res.status(400).json({ msg: 'Invalid booking status.' });
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ msg: 'Booking not found.' });
    const allowed = {
      pending: ['arrived', 'in-progress', 'cancelled'],
      arrived: ['in-progress', 'cancelled'],
      'in-progress': ['completed'],
      completed: [],
      cancelled: []
    };
    if (!allowed[booking.status].includes(status)) {
      return res.status(409).json({ msg: `Cannot move a booking from ${booking.status} to ${status}.` });
    }
    booking.status = status;
    if (status === 'completed') booking.assignedTo = req.user.id;
    await booking.save();
    return res.json(booking);
  } catch {
    return res.status(500).json({ msg: 'Unable to update booking.' });
  }
});

router.delete('/:id', authenticate, authorize('admin'), async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ msg: 'Invalid booking ID.' });
    const deleted = await Booking.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ msg: 'Booking not found.' });
    return res.json({ msg: 'Booking deleted.' });
  } catch {
    return res.status(500).json({ msg: 'Unable to delete booking.' });
  }
});

module.exports = router;
