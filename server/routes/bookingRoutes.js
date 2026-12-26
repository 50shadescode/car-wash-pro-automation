const express = require('express');
const { dbRequest } = require('../lib/supabase');
const { authenticate, authorize } = require('../middleware/auth');
const router = express.Router();
const prices = { 'Basic Wash': 800, 'Executive Wash': 1500, 'Full Detail': 3000 };
const services = Object.keys(prices);
const statuses = ['pending', 'arrived', 'in-progress', 'completed', 'cancelled'];
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function normalizePlate(value) { return String(value || '').toUpperCase().replace(/\s+/g, ' ').trim(); }
function serializeBooking(row) {
  return { _id: row.id, id: row.id, customerName: row.customer_name, email: row.email, phone: row.phone,
    vehicleType: row.vehicle_type, licensePlate: row.license_plate, service: row.service, date: row.booking_date,
    time: row.booking_time, status: row.status, totalPrice: row.total_price, paymentStatus: row.payment_status,
    assignedTo: row.assigned_to, createdAt: row.created_at, updatedAt: row.updated_at };
}
function handleDbError(res, error, fallback) {
  if (error.code === '23505') return res.status(409).json({ msg: 'A booking with these details already exists.' });
  console.error(fallback, error.message);
  return res.status(500).json({ msg: fallback });
}
router.post('/', async (req, res) => {
  try {
    const { customerName, email, phone, vehicleType, licensePlate, service, date, time } = req.body || {};
    if (![customerName,email,phone,vehicleType,licensePlate,service,date,time].every(v => typeof v === 'string' && v.trim())) return res.status(400).json({ msg: 'Please complete all booking fields.' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return res.status(400).json({ msg: 'Enter a valid email address.' });
    if (!/^(?:\+?254|0)\d{9}$/.test(phone.replace(/[\s-]/g, ''))) return res.status(400).json({ msg: 'Enter a valid Kenyan phone number.' });
    if (!['Sedan','SUV','Motorbike'].includes(vehicleType)) return res.status(400).json({ msg: 'Select a valid vehicle type.' });
    if (!services.includes(service)) return res.status(400).json({ msg: 'Select a valid service.' });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) return res.status(400).json({ msg: 'Select a valid booking date.' });
    if (date < new Date().toISOString().slice(0,10)) return res.status(400).json({ msg: 'Booking date cannot be in the past.' });
    if (!/^(0[1-9]|1[0-2]):00 (AM|PM)$/.test(time)) return res.status(400).json({ msg: 'Select a valid time slot.' });
    const rows = await dbRequest('bookings', { method: 'POST', body: {
      customer_name: customerName.trim(), email: email.trim().toLowerCase(), phone: phone.trim(),
      vehicle_type: vehicleType, license_plate: normalizePlate(licensePlate), service, booking_date: date,
      booking_time: time, total_price: prices[service], status: 'pending', payment_status: 'pending'
    }});
    return res.status(201).json({ msg: 'Booking created. Payment has not yet been collected.', booking: serializeBooking(rows[0]) });
  } catch (error) { return handleDbError(res, error, 'Could not create booking. Check the details and try again.'); }
});
router.get('/', authenticate, authorize('staff','admin'), async (req,res) => {
  try { const rows = await dbRequest('bookings?select=*&order=created_at.desc&limit=500'); return res.json(rows.map(serializeBooking)); }
  catch(error) { return handleDbError(res,error,'Unable to load bookings.'); }
});
router.get('/scan/:plate', authenticate, authorize('staff','admin'), async (req,res) => {
  try {
    const plate = normalizePlate(req.params.plate);
    if (!plate) return res.status(400).json({ msg: 'Enter a licence plate.' });
    const matches = await dbRequest(`bookings?license_plate=eq.${encodeURIComponent(plate)}&status=eq.pending&select=*&limit=1`);
    if (!matches.length) return res.status(404).json({ msg: 'No pending booking found for this plate.' });
    const rows = await dbRequest(`bookings?id=eq.${matches[0].id}&status=eq.pending`, { method:'PATCH', body:{status:'arrived'} });
    if (!rows.length) return res.status(409).json({ msg: 'This booking has already changed. Refresh and try again.' });
    return res.json({ msg:'Vehicle arrival recorded.', booking:serializeBooking(rows[0]) });
  } catch(error) { return handleDbError(res,error,'Vehicle scan failed.'); }
});
router.put('/:id', authenticate, authorize('staff','admin'), async (req,res) => {
  try {
    if (!uuidPattern.test(req.params.id)) return res.status(400).json({ msg:'Invalid booking ID.' });
    const { status } = req.body || {};
    if (!statuses.includes(status)) return res.status(400).json({ msg:'Invalid booking status.' });
    const currentRows = await dbRequest(`bookings?id=eq.${req.params.id}&select=*&limit=1`);
    const current = currentRows[0];
    if (!current) return res.status(404).json({ msg:'Booking not found.' });
    const allowed = { pending:['arrived','in-progress','cancelled'], arrived:['in-progress','cancelled'], 'in-progress':['completed'], completed:[], cancelled:[] };
    if (!allowed[current.status].includes(status)) return res.status(409).json({ msg:`Cannot move a booking from ${current.status} to ${status}.` });
    const patch = { status }; if (status === 'completed') patch.assigned_to = req.user.id;
    const rows = await dbRequest(`bookings?id=eq.${req.params.id}&status=eq.${current.status}`, { method:'PATCH', body:patch });
    if (!rows.length) return res.status(409).json({ msg:'This booking has already changed. Refresh and try again.' });
    return res.json(serializeBooking(rows[0]));
  } catch(error) { return handleDbError(res,error,'Unable to update booking.'); }
});
router.delete('/:id', authenticate, authorize('admin'), async (req,res) => {
  try {
    if (!uuidPattern.test(req.params.id)) return res.status(400).json({ msg:'Invalid booking ID.' });
    const rows = await dbRequest(`bookings?id=eq.${req.params.id}`, { method:'DELETE' });
    if (!rows.length) return res.status(404).json({ msg:'Booking not found.' });
    return res.json({ msg:'Booking deleted.' });
  } catch(error) { return handleDbError(res,error,'Unable to delete booking.'); }
});
module.exports = router;
