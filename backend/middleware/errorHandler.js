// Global error-handling middleware mapping Mongoose and server errors cleanly
const errorHandler = (err, req, res, next) => {
  // Mongoose schema validation error
  if (err.name === 'ValidationError') {
    const errors = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({
      success: false,
      message: errors[0] || 'Validation failed',
      errors
    });
  }

  // MongoDB duplicate key error (e.g., duplicate email or active slot)
  if (err.code === 11000) {
    const keys = Object.keys(err.keyPattern || err.keyValue || {});
    let message = 'Duplicate resource already exists';
    if (keys.includes('email')) {
      message = 'Email is already registered';
    } else if (keys.includes('doctorId') || keys.includes('timeSlot')) {
      message = 'Selected time slot is already booked for this doctor';
    } else if (keys.includes('appointmentNo')) {
      message = 'Appointment number conflict, please try again';
    }
    return res.status(409).json({
      success: false,
      message
    });
  }

  // Mongoose invalid ObjectId cast error
  if (err.name === 'CastError') {
    return res.status(400).json({
      success: false,
      message: 'Invalid resource ID format'
    });
  }

  // Fallback for unexpected server errors (no stack trace exposed)
  return res.status(err.statusCode || 500).json({
    success: false,
    message: err.statusCode ? err.message : 'Internal server error'
  });
};

module.exports = errorHandler;
