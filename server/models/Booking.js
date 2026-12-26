const mongoose = require('mongoose');

const BookingSchema = new mongoose.Schema({
  customerName: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
  phone: { type: String, required: true, trim: true, maxlength: 20 },
  vehicleType: { type: String, required: true, enum: ['Sedan', 'SUV', 'Motorbike'] },
  licensePlate: { type: String, required: true, uppercase: true, trim: true, maxlength: 15, index: true },
  service: { type: String, required: true, enum: ['Basic Wash', 'Executive Wash', 'Full Detail'] },
  date: { type: String, required: true },
  time: { type: String, required: true },
  status: { type: String, enum: ['pending', 'arrived', 'in-progress', 'completed', 'cancelled'], default: 'pending', index: true },
  totalPrice: { type: Number, required: true, min: 0 },
  paymentStatus: { type: String, enum: ['pending', 'paid', 'failed', 'refunded'], default: 'pending' },
  assignedTo: { type: String, default: null }
}, { timestamps: true });

BookingSchema.index({ licensePlate: 1, date: 1, time: 1 });
module.exports = mongoose.model('Booking', BookingSchema);
