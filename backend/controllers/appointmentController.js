const mongoose = require('mongoose');
const Appointment = require('../models/Appointment');
const Doctor = require('../models/Doctor');
const appointmentEvents = require('../events/appointmentEvents');

const ALLOWED_TRANSITIONS = {
  booked: 'checked-in',
  'checked-in': 'in-consultation',
  'in-consultation': 'completed'
};

// POST /api/v1/appointments
const bookAppointment = async (req, res, next) => {
  try {
    const { doctorId, timeSlot, visitType } = req.body;
    const date = req.normalizedDate;

    const doctor = await Doctor.findById(doctorId);
    if (!doctor || !doctor.isAvailable) {
      return res.status(400).json({
        success: false,
        message: 'Selected doctor does not exist or is currently unavailable'
      });
    }

    // Check for an existing non-cancelled appointment on the same doctor, date, and slot
    const existingAppointment = await Appointment.findOne({
      doctorId,
      date,
      timeSlot,
      status: { $ne: 'cancelled' }
    });

    if (existingAppointment) {
      return res.status(409).json({
        success: false,
        message: 'Selected time slot is already booked for this doctor'
      });
    }

    // Authoritative server-side fee calculation (ignore client-supplied fee)
    const fee =
      visitType === 'video'
        ? Math.round(doctor.consultationFee * 0.8)
        : doctor.consultationFee;

    const appointmentNo = `MS${Date.now()}${Math.floor(100 + Math.random() * 900)}`;

    const appointment = await Appointment.create({
      appointmentNo,
      patientId: req.user.id,
      doctorId,
      date,
      timeSlot,
      visitType,
      fee,
      status: 'booked'
    });

    // Emit event asynchronously without waiting for reminder completion
    appointmentEvents.emit('appointment-booked', {
      appointmentNo: appointment.appointmentNo,
      doctorName: doctor.name,
      date: appointment.date,
      timeSlot: appointment.timeSlot
    });

    return res.status(201).json({
      success: true,
      message: 'Appointment booked successfully',
      data: appointment
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/v1/appointments/my
const getMyAppointments = async (req, res, next) => {
  try {
    const appointments = await Appointment.find({ patientId: req.user.id })
      .sort({ date: -1, createdAt: -1 })
      .populate('doctorId', 'name specialization');

    return res.status(200).json({
      success: true,
      message: 'Appointments retrieved successfully',
      data: appointments
    });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/v1/appointments/:id/cancel
const cancelAppointment = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid appointment ID'
      });
    }

    const appointment = await Appointment.findById(id);
    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found'
      });
    }

    if (appointment.patientId.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: you can only cancel your own appointments'
      });
    }

    if (appointment.status !== 'booked') {
      return res.status(400).json({
        success: false,
        message: 'Only booked appointments can be cancelled'
      });
    }

    const updated = await Appointment.findOneAndUpdate(
      { _id: id, patientId: req.user.id, status: 'booked' },
      { $set: { status: 'cancelled' } },
      { new: true }
    ).populate('doctorId', 'name specialization');

    if (!updated) {
      return res.status(400).json({
        success: false,
        message: 'Appointment could not be cancelled'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Appointment cancelled successfully',
      data: updated
    });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/v1/appointments/:id/status
const updateAppointmentStatus = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid appointment ID'
      });
    }

    const appointment = await Appointment.findById(id);
    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found'
      });
    }

    const nextAllowedStatus = ALLOWED_TRANSITIONS[appointment.status];
    if (!nextAllowedStatus) {
      return res.status(400).json({
        success: false,
        message: `Cannot transition appointment from '${appointment.status}' status`
      });
    }

    const requestedStatus = req.body && req.body.status;
    if (requestedStatus && requestedStatus !== nextAllowedStatus) {
      return res.status(400).json({
        success: false,
        message: `Invalid status transition from '${appointment.status}' to '${requestedStatus}'. Next allowed status is '${nextAllowedStatus}'`
      });
    }

    appointment.status = nextAllowedStatus;
    await appointment.save();

    return res.status(200).json({
      success: true,
      message: `Appointment status updated to '${nextAllowedStatus}'`,
      data: appointment
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  bookAppointment,
  getMyAppointments,
  cancelAppointment,
  updateAppointmentStatus
};
