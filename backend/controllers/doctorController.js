const mongoose = require('mongoose');
const Doctor = require('../models/Doctor');
const cache = require('../config/cache');

const DOCTORS_CACHE_KEY = 'doctors:all';

// GET /api/v1/doctors
const getDoctors = async (req, res, next) => {
  try {
    const cachedDoctors = cache.get(DOCTORS_CACHE_KEY);
    if (cachedDoctors) {
      res.set('X-Cache', 'HIT');
      return res.status(200).json({
        success: true,
        message: 'Doctors retrieved from cache',
        data: cachedDoctors
      });
    }

    const doctors = await Doctor.find().sort({ name: 1 }).lean();
    cache.set(DOCTORS_CACHE_KEY, doctors);
    res.set('X-Cache', 'MISS');

    return res.status(200).json({
      success: true,
      message: 'Doctors retrieved from database',
      data: doctors
    });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/v1/doctors/:id
const updateDoctorAvailability = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid doctor ID'
      });
    }

    const doctor = await Doctor.findById(id);
    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: 'Doctor not found'
      });
    }

    if (req.body.isAvailable !== undefined) {
      if (typeof req.body.isAvailable !== 'boolean') {
        return res.status(400).json({
          success: false,
          message: 'isAvailable must be a boolean'
        });
      }
      doctor.isAvailable = req.body.isAvailable;
    } else {
      doctor.isAvailable = !doctor.isAvailable;
    }

    await doctor.save();

    // Invalidate doctor list cache so subsequent GET reflects updated availability
    cache.del(DOCTORS_CACHE_KEY);

    return res.status(200).json({
      success: true,
      message: 'Doctor availability updated successfully',
      data: doctor
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getDoctors,
  updateDoctorAvailability
};
