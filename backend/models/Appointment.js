const mongoose = require('mongoose');

const ALLOWED_TIME_SLOTS = [
  '09:00',
  '09:30',
  '10:00',
  '10:30',
  '11:00',
  '11:30',
  '12:00',
  '12:30'
];

const ALLOWED_VISIT_TYPES = ['in-person', 'video'];

const ALLOWED_STATUSES = [
  'booked',
  'checked-in',
  'in-consultation',
  'completed',
  'cancelled'
];

const appointmentSchema = new mongoose.Schema(
  {
    appointmentNo: {
      type: String,
      required: [true, 'Appointment number is required'],
      unique: true,
      trim: true
    },
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Patient ID is required']
    },
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Doctor',
      required: [true, 'Doctor ID is required']
    },
    date: {
      type: Date,
      required: [true, 'Appointment date is required']
    },
    timeSlot: {
      type: String,
      required: [true, 'Time slot is required'],
      enum: {
        values: ALLOWED_TIME_SLOTS,
        message: 'Invalid time slot'
      }
    },
    visitType: {
      type: String,
      enum: {
        values: ALLOWED_VISIT_TYPES,
        message: 'Visit type must be in-person or video'
      },
      default: 'in-person'
    },
    fee: {
      type: Number,
      min: [0, 'Fee cannot be negative']
    },
    status: {
      type: String,
      enum: {
        values: ALLOWED_STATUSES,
        message: 'Invalid appointment status'
      },
      default: 'booked'
    }
  },
  {
    timestamps: true,
    collection: 'Appointment'
  }
);

// Required compound indexes for slot lookup and patient history
appointmentSchema.index({ doctorId: 1, date: 1, timeSlot: 1 });
appointmentSchema.index({ patientId: 1, date: -1 });

// Unique partial index to prevent simultaneous double booking of active slots
appointmentSchema.index(
  { doctorId: 1, date: 1, timeSlot: 1 },
  {
    unique: true,
    name: 'unique_active_slot',
    partialFilterExpression: {
      status: { $in: ['booked', 'checked-in', 'in-consultation', 'completed'] }
    }
  }
);

module.exports = mongoose.model('Appointment', appointmentSchema);
